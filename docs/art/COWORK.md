# Paste this into Claude Cowork (Higgsfield connector on)

Open **Claude Cowork**, make sure the **Higgsfield** connector is switched on, and paste everything inside the
box below as one message. It runs on your unlimited generations there. Then come back to Claude Code and say
"done": the pictures are in the same Higgsfield account, so Claude Code can fetch them from there.

```
Use the Higgsfield connector to generate 16 images on my UNLIMITED generations (use_unlim: true on every
request; if unlimited is refused, stop and tell me instead of spending credits).

Model: nano_banana_pro. Aspect ratio 16:9. Resolution 2k. For EVERY request attach these three reference
images, already in my Higgsfield library (role "image_references"):
  80e13695-50db-4aef-89d2-4fd628f7a5a2   (style plate: Bunny, Bear and ME)
  56d0a133-036f-45db-bdb3-75b156b56c63   (Bunny pose sheet)
  e593ccfc-825c-434a-b7c9-981a8fc3e26f   (ME pose sheet)

Make 4 variants of each of the 4 prompts below (16 images in total), with generate_image_batch.
Wait for all of them, then show them all together with show_generation_by_ids.
At the end, give me a plain list: prompt number, variant number, job_id.

STYLE (start of every prompt, keep it word for word):
"Character lineup for a preschool learning game, in EXACTLY the same art style as the attached references
(Bunny, Bear and ME): flat 2D vector cartoon, soft and round, thick smooth outlines in a darker shade of each
fill colour (never black), pastel fills with one soft top-left highlight, big shiny eyes with two white
highlights, rosy round cheeks, small cute smiles. Full body, front view, standing side by side on one
invisible ground line, same scale, evenly spaced with big gaps, arms relaxed at the sides, soft oval shadow
under each. Plain flat white background. No text, no labels, no numbers, no logos, no frames."

PROMPT 1, KIDS: STYLE + "Chibi proportions, about 3 heads tall. FOUR original cartoon children about 5 years
old: (1) a girl with dark brown hair in two puffy pigtails tied with yellow bows, light olive skin, pink
t-shirt with a white heart, purple leggings, white sneakers with pink laces; (2) a girl with curly black hair
in a round puff and a mint headband, warm brown skin, sunny yellow dress with white polka dots, mint sneakers;
(3) a boy with straight black hair and a neat fringe, light skin, green hoodie with a tiny leaf on the chest,
orange shorts, blue sneakers; (4) a boy with short curly dark hair, deep brown skin, red t-shirt with a white
star, navy shorts, yellow sneakers. Happy, friendly, gentle expressions."

PROMPT 2, TEENS AND GROWN-UPS: STYLE + "Cute and child-friendly, slightly taller and less chibi than the kids:
teens about 4 heads tall, adults about 4.5 heads tall. FIVE original cartoon characters: (1) a teen girl
about 14, long dark brown ponytail, light skin, lavender sweatshirt, light blue jeans, white sneakers; (2) a
teen boy about 14, short wavy brown hair, olive skin, teal t-shirt with a lightning bolt, grey joggers,
orange sneakers; (3) a friendly mom wearing a soft coral hijab wrapped neatly, light skin, long cream
cardigan over a sky-blue top, long navy skirt, comfortable shoes; (4) a friendly mom with shoulder-length
wavy brown hair, light olive skin, mustard sweater, dark blue jeans, white sneakers; (5) a friendly dad with
short black hair and a short neat beard, light olive skin, green polo shirt, beige trousers, brown sneakers.
Happy, kind expressions."

PROMPT 3, ANIMALS A: STYLE + "Chibi proportions: head about 1.3 times the body width, about 3 heads tall,
standing upright on two legs like the reference Bunny and Bear, short rounded arms with mitten paws. FIVE
original cute animal characters: (1) a ginger kitten with cream belly and muzzle, pink inner ears, tiny
lilac scarf; (2) a white puppy with one floppy caramel ear and a caramel patch over one eye, red collar with
a gold tag; (3) a panda cub with black ears, eye patches, arms and legs, white body, small bamboo-green
bandana; (4) an orange fox cub with a white chest and tail tip, big fluffy tail, small blue bow tie; (5) a
baby elephant in soft grey-blue with pink inner ears and a short curled trunk, tiny yellow hat."

PROMPT 4, ANIMALS B: STYLE + "Chibi proportions: head about 1.3 times the body width, about 3 heads tall,
standing upright on two legs like the reference Bunny and Bear, short rounded arms with mitten paws. FIVE
original cute animal characters: (1) a lion cub with a soft round golden mane, cream muzzle, little tail
tuft; (2) a baby penguin, navy back, white tummy, orange feet and beak, tiny pink earmuffs; (3) a fluffy
yellow duckling with an orange beak and feet, small blue sailor collar; (4) a little pink pig with a round
snout, curly tail, green overalls; (5) a white unicorn foal with a pastel rainbow mane and tail and a small
golden horn, standing upright like the others."
```
