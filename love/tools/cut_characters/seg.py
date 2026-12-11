import cv2, numpy as np, json, sys, os
DL = __import__('os').environ.get('CUT_SRC', __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '../../../art/source-png'))
def mask_of(img):
    # foreground = anything not near-white
    d = 255 - img.min(axis=2).astype(np.int16)
    m = (d > 22).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5,5),np.uint8))
    # fill holes (white interior highlights / eye whites)
    ff = m.copy(); h,w = m.shape; z = np.zeros((h+2,w+2),np.uint8)
    cv2.floodFill(ff, z, (0,0), 1)
    holes = (ff==0)
    return (m | holes).astype(np.uint8)
def comps(name):
    img = cv2.imread(f'{DL}/{name}_parts.png')
    m = mask_of(img)
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    out=[]
    for i in range(1,n):
        x,y,w,h,a = st[i]
        if a < 150: continue
        out.append([int(x),int(y),int(w),int(h),int(a)])
    out.sort(key=lambda b:(round((b[1]+b[3]/2)/170), b[0]))
    return img, out
if __name__=='__main__':
    names=[l.strip() for l in open('chars.txt')]
    allc={}
    for nm in names:
        img,c = comps(nm); allc[nm]=c
        vis = img.copy()
        for k,(x,y,w,h,a) in enumerate(c):
            cv2.rectangle(vis,(x,y),(x+w,y+h),(0,0,255),3)
            cv2.putText(vis,str(k),(x+4,y+38),cv2.FONT_HERSHEY_SIMPLEX,1.4,(255,0,0),4)
        cv2.imwrite(f'ann_{nm}.jpg', cv2.resize(vis,(1600,893)),[cv2.IMWRITE_JPEG_QUALITY,80])
        print(nm, len(c))
    json.dump(allc,open('comps.json','w'))
