import io, cairosvg
from PIL import Image
import rig

def svg_doc(inner, vb, w, h, bg=None):
    x, y, ww, hh = vb
    b = f'<rect x="{x}" y="{y}" width="{ww}" height="{hh}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'viewBox="{x} {y} {ww} {hh}" width="{w}" height="{h}">{b}{inner}</svg>')

def png(svg):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA')

def render_pose(ch, pose, scale=2, vb=(-110, -230, 220, 310), bg=None, extra=None, shadow=True):
    inner = ''
    if shadow:
        r = pose['root']; lift = max(0, -r['y'])
        sw = 46 * max(0.55, 1 - lift / 120)
        inner += f'<ellipse cx="{r["x"]:.2f}" cy="{rig.GROUND_ANKLE+17}" rx="{sw:.1f}" ry="{sw*0.17:.1f}" fill="#3a5a2a" opacity="{0.18*max(.5,1-lift/120):.3f}"/>'
    inner += rig.pose_svg_group(ch, pose, extra)
    return png(svg_doc(inner, vb, int(vb[2] * scale), int(vb[3] * scale), bg))
