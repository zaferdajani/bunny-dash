import json,sys
KIDS='b76ed862-b5df-43b5-956c-7c3295f3869c'; FAM='7762abe5-5bd4-4733-a02a-2bcd62baeede'
ANA='57f602c7-32cd-401e-9988-ef1ed21e5f63'; ANB='f597def5-27e3-440b-aad1-2b07f26cee56'
STYLE='80e13695-50db-4aef-89d2-4fd628f7a5a2'; PARTS='b69ae403-e0eb-4967-8816-b0316f53a38d'
POS=['1st from the left','2nd from the left','3rd from the left','4th from the left','5th from the left']
C=[ # id, lineup, pos, kind, description
('girl_pigtails',KIDS,0,'person','girl about 5 with dark brown pigtails and yellow bows, light warm peach skin, pink t-shirt with a heart, purple leggings, purple shoes'),
('girl_puff',KIDS,1,'person','girl about 5 with a curly black hair puff and mint headband, warm brown skin, yellow polka-dot dress, mint leggings, yellow shoes'),
('boy_fringe',KIDS,2,'person','boy about 5 with straight black hair and a fringe, light skin, green hoodie with a leaf, orange shorts, green sneakers'),
('boy_curly',KIDS,3,'person','boy about 5 with short curly dark brown hair, deep brown skin, red t-shirt with a star, navy shorts, red sneakers'),
('teen_girl',FAM,0,'person','teen girl with a long dark brown ponytail, light skin, lavender hoodie, light blue jeans, lilac sneakers'),
('teen_boy',FAM,1,'person','teen boy with wavy brown hair, light skin, teal t-shirt with a lightning bolt, grey joggers, teal sneakers'),
('mom_hijab',FAM,2,'person','mom in a soft coral hijab with light blue under-scarf, warm tan skin, cream cardigan, sky-blue top, long navy skirt, navy flats'),
('mom',FAM,3,'person','mom with shoulder-length wavy brown hair, light skin, mustard sweater, jeans, tan flats'),
('dad',FAM,4,'person','dad with short black hair and a short neat black beard, warm tan skin, green polo shirt, beige trousers, brown shoes'),
('kitten',ANA,0,'animal','ginger tabby kitten with cream belly and muzzle, pink inner ears, lilac scarf, striped tail'),
('puppy',ANA,1,'animal','white puppy with caramel floppy ears and a caramel eye patch, red collar with a gold tag, small white tail'),
('panda',ANA,2,'animal','panda cub with black ears, eye patches, arms and legs, white body, green bandana, tiny round tail'),
('fox',ANA,3,'animal','orange fox cub with white chest and muzzle, big fluffy orange tail with a white tip, blue bow tie'),
('elephant',ANA,4,'animal','grey-blue baby elephant with big pink-lined ears, short curled trunk, tiny yellow hat, small tail'),
('lion',ANB,0,'animal','golden lion cub with a soft round darker-gold mane, cream muzzle and belly, tail with a tuft'),
('penguin',ANB,1,'animal','baby penguin with dark grey back, white face and tummy, orange beak and feet, pink earmuffs'),
('duckling',ANB,2,'animal','yellow duckling with orange beak and feet, blue sailor collar, small wings used as arms, tiny tail feathers'),
('piglet',ANB,3,'animal','pink piglet with round snout, green overalls with yellow buttons, curly tail'),
('unicorn',ANB,4,'animal','white unicorn foal with pastel rainbow mane and tail, small golden horn, pink hooves'),
]
SY=("flat 2D vector preschool cartoon in EXACTLY the style of the attached references: soft and round, thick smooth outlines in a darker shade of each fill colour (never black), "
    "pastel fills with one soft top-left highlight, big shiny eyes with two white highlights, rosy cheeks. Plain flat white background. No text, no labels, no numbers, no grid lines, no frames.")
def model(c):
    i,l,p,k,d=c
    return {"model":"nano_banana_pro","aspect_ratio":"16:9","resolution":"2k","use_unlim":False,
      "medias":[{"value":l,"role":"image_references"},{"value":STYLE,"role":"image_references"}],
      "prompt":f"Character model sheet for ONE character only: the {d}, who is the {POS[p]} in the first attached image. Keep that design EXACTLY: same face, colours, outfit, accessories and chibi proportions. "
      f"Top row, full body at the same size, standing on one ground line: front view, three-quarter view facing screen-left, side profile facing screen-left, back view. "
      f"Bottom row, head and shoulders, same size: happy smile, big laugh with eyes closed (^ ^), surprised O mouth, talking with open mouth, eyes closed blinking, sleepy. Wide gaps between drawings. {SY}"}
def parts(c):
    i,l,p,k,d=c
    extra=("the ears as one separate pair (left ear and right ear), and the tail as a separate piece" if k=='animal'
           else "the hair pieces that hang loose (ponytail, pigtails, curls or hijab tail) as separate pieces")
    return {"model":"nano_banana_pro","aspect_ratio":"16:9","resolution":"2k","use_unlim":False,
      "medias":[{"value":l,"role":"image_references"},{"value":PARTS,"role":"image_references"},{"value":STYLE,"role":"image_references"}],
      "prompt":f"Cut-out puppet PARTS SHEET for ONE character: the {d}, who is the {POS[p]} in the first attached image. Copy the LAYOUT and the kind of pieces of the second attached image (a cut-out puppet's parts), but draw this character's own parts in its own colours and outfit. "
      f"Every part separate with big white gaps, same scale as each other, each a closed shape with its full outline, limbs straight and vertical with rounded ends at the joints: "
      f"head front with NO eyes and NO mouth (cheeks only), head side view facing screen-left, head back view; {extra}; eyes open (pair), eyes blinking (pair), eyes happy ^ ^ (pair); "
      f"mouths: closed smile, open, wide smile, small O; torso front, torso side, torso back: each torso STOPS AT THE WAIST/HIPS (clothing included, NO legs, NO arms, NO head attached; a dress or skirt stops at the hips too); upper arm (sleeve); lower arm ending at the wrist with NO hand or paw on it; "
      f"hand left and right as round mitten fists, hand left and right as open palms; upper leg; lower leg ending at the ankle with NO foot on it; left foot and right foot (shoes or paws). {SY}"}
if __name__=='__main__':
    names=sys.argv[1].split(',') ; kinds=sys.argv[2].split(',')
    req=[];n=0
    for c in C:
        if c[0] in names:
            for k in kinds:
                req.append({"index":n,"params":(model(c) if k=='model' else parts(c))}); n+=1
    print(json.dumps(req))
