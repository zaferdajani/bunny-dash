"""Bunny Dash camera helper (Route A of the handover): webcam -> MediaPipe Pose -> 33 body points over UDP.

Only numbers leave this program; the camera picture never does (and nothing leaves the computer unless you
point --host at another device on the home Wi-Fi, e.g. an Android TV running the game).

    pip install mediapipe opencv-python
    python pose_server.py                      # webcam 0 -> 127.0.0.1:47800, lite model, auto full model
    python pose_server.py --cam 1 --show       # second camera, with a preview window for the grown-up
    python pose_server.py --video hops.mp4     # replay a recorded clip (for testing)

Same settings as the web game (§4.1): Pose Landmarker lite float16, VIDEO mode, 1 pose, all confidences 0.4.
If the whole body is never seen in the first 6 s it quietly switches to the FULL model; if the full model's
median frame time over 40 frames is > 80 ms (< ~12 fps) it goes back to lite.
Frames are sent UN-mirrored (raw camera image, x in 0..1, y down); the game mirrors only for display.
Two people (family games): --players 2 (default) adds "l2" with the second person's 33 points.
Message: {"t":"p","seq":n,"ts":capture_ms,"cap":epoch_ms,"w":W,"h":H,"l":[x,y,z,vis]*33,"model":"lite","ms":inference_ms}
"""
import argparse, json, os, socket, statistics, sys, time, urllib.request

URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_{0}/float16/latest/pose_landmarker_{0}.task"
HERE = os.path.dirname(os.path.abspath(__file__))


def model_path(kind):
    p = os.path.join(HERE, f"pose_landmarker_{kind}.task")
    if not os.path.exists(p):                      # one-time download of the Google model (Apache-2.0)
        print(f"downloading the {kind} pose model ...", flush=True)
        urllib.request.urlretrieve(URL.format(kind), p + ".part")
        os.replace(p + ".part", p)
    return p


PLAYERS = 1


def make_detector(kind):
    import mediapipe as mp
    V = mp.tasks.vision
    opts = V.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=model_path(kind)),
        running_mode=V.RunningMode.VIDEO, num_poses=PLAYERS,
        min_pose_detection_confidence=0.4, min_pose_presence_confidence=0.4, min_tracking_confidence=0.4)
    return V.PoseLandmarker.create_from_options(opts)


def full_body(lms):
    """head and feet visible (the 'whole body in the box' test of the calibration)"""
    v = lambda i: lms[i].visibility > 0.3
    return all(lms[i].visibility > 0.35 for i in (11, 12, 23, 24)) and (v(27) or v(28)) and any(v(i) for i in (0, 7, 8))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--cam", type=int, default=0, help="camera index (try 1, 2 for an external webcam)")
    ap.add_argument("--video", help="read a video file instead of a camera")
    ap.add_argument("--host", default="127.0.0.1", help="where the game runs (IP of the TV box on the home Wi-Fi)")
    ap.add_argument("--port", type=int, default=47800)
    ap.add_argument("--model", choices=["auto", "lite", "full"], default="auto")
    ap.add_argument("--mirror", action="store_true", help="only for a camera that delivers mirrored frames")
    ap.add_argument("--show", action="store_true", help="preview window with the dots (stays on this computer)")
    ap.add_argument("--realtime", action="store_true", help="with --video: pace frames at the clip's frame rate")
    ap.add_argument("--players", type=int, choices=[1, 2], default=2, help="how many people to track (family games need 2)")
    ap.add_argument("--dump", help="also write every message as JSON lines to this file (testing)")
    a = ap.parse_args(argv)

    import cv2
    import mediapipe as mp
    global PLAYERS
    PLAYERS = a.players
    kind = "lite" if a.model in ("auto", "lite") else "full"
    det = make_detector(kind)
    cap = cv2.VideoCapture(a.video if a.video else a.cam)
    if not a.video:
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720); cap.set(cv2.CAP_PROP_FPS, 30)
    if not cap.isOpened():
        print("Could not open the camera. Try --cam 1 (or close other apps using the webcam).", file=sys.stderr)
        return 2
    vid_fps = cap.get(cv2.CAP_PROP_FPS) or 30
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    dump = open(a.dump, "w") if a.dump else None
    seq, t0, last_ts, start = 0, time.monotonic(), -1, time.monotonic()
    ever_full, times = False, []
    print(f"camera helper running: model {kind}, sending to {a.host}:{a.port}. Ctrl+C to stop.", flush=True)
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                if a.video:
                    break
                time.sleep(0.01); continue
            if a.mirror:
                frame = cv2.flip(frame, 1)
            if a.video:
                ts = int(seq * 1000 / vid_fps)          # clip time, so replays are deterministic
            else:
                ts = int((time.monotonic() - t0) * 1000)
            if ts <= last_ts:                           # VIDEO mode needs strictly increasing timestamps
                ts = last_ts + 1
            last_ts = ts
            cap_ms = time.time() * 1000
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            t1 = time.perf_counter()
            res = det.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
            ms = (time.perf_counter() - t1) * 1000
            times.append(ms); times = times[-40:]
            seq += 1
            h, w = frame.shape[:2]
            msg = {"t": "p", "seq": seq, "ts": ts, "cap": round(cap_ms, 1), "w": w, "h": h, "model": kind, "ms": round(ms, 1)}
            if res.pose_landmarks:
                # biggest person first (the child nearest the camera); "l2" = the second person, if any
                people = sorted(res.pose_landmarks, key=lambda L: -abs(L[24].y - L[12].y))
                for k, lms in enumerate(people[:2]):
                    msg["l" if k == 0 else "l2"] = [round(v, 4) for p in lms for v in (p.x, p.y, p.z, p.visibility)]
                ever_full = ever_full or full_body(people[0])
            else:
                msg["l"], msg["none"] = [], True
            data = json.dumps(msg, separators=(",", ":")).encode()
            sock.sendto(data, (a.host, a.port))
            if dump:
                dump.write(data.decode() + "\n")
            # model switching (§4.1)
            if a.model == "auto":
                if kind == "lite" and not ever_full and time.monotonic() - start > 6:
                    kind, det, times = "full", make_detector("full"), []
                    print("body not found with the lite model: switching to the full model", flush=True)
                elif kind == "full" and len(times) >= 40 and statistics.median(times) > 80:
                    kind, det, times = "lite", make_detector("lite"), []
                    print("full model too slow (< 12 fps): back to lite", flush=True)
            if a.show:
                if res.pose_landmarks:
                    for p in res.pose_landmarks[0]:
                        if p.visibility > 0.3:
                            cv2.circle(frame, (int(p.x * w), int(p.y * h)), 5, (255, 230, 80), -1)
                cv2.putText(frame, f"{kind} {ms:.0f} ms", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)
                cv2.imshow("Bunny Dash camera (stays on this computer)", cv2.flip(frame, 1))
                if cv2.waitKey(1) & 0xFF in (27, ord("q")):
                    break
            if a.video and a.realtime:
                time.sleep(max(0, 1 / vid_fps - ms / 1000))
    except KeyboardInterrupt:
        pass
    finally:
        if dump:
            dump.close()
        cap.release()
        det.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
