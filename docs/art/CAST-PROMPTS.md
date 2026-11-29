# Bunny Dash: new cast, Higgsfield prompts (step 1: designs for approval)

Higgsfield's unlimited generations do not work from Claude Code. Run these in **Claude chat** or **Claude Cowork**
(with the Higgsfield connector), or in ChatGPT.

**How:**
1. Attach the style reference `love/docs/character-pack/preview.png` (Bunny, Bear and ME) to every prompt.
2. Model: **Nano Banana Pro**, aspect **16:9**, resolution **2K**. Make 2–4 variants of each.
3. Send the pictures you like back to Claude Code. They become the approved designs for step 2.

Every prompt starts with the same style text so all characters match Bunny, Bear and ME.

---

## 1. Kids (about 5 years old)

```
Character lineup for a preschool learning game, in EXACTLY the same art style as the attached reference (Bunny, Bear and ME): flat 2D vector cartoon, soft and round, thick smooth outlines in a darker shade of each fill colour (never black), pastel fills with one soft top-left highlight, chibi proportions (about 3 heads tall), big shiny eyes with two white highlights, rosy round cheeks, small cute smiles. Draw FOUR original cartoon children about 5 years old, standing side by side, full body, front view, same height and scale, arms relaxed at their sides, evenly spaced with big gaps, all standing on one invisible ground line with a soft oval shadow under each: (1) a girl with dark brown hair in two puffy pigtails tied with yellow bows, light olive skin, pink t-shirt with a white heart, purple leggings, white sneakers with pink laces; (2) a girl with curly black hair in a round puff and a mint headband, warm brown skin, sunny yellow dress with white polka dots, mint sneakers; (3) a boy with straight black hair and a neat fringe, light skin, green hoodie with a tiny leaf on the chest, orange shorts, blue sneakers; (4) a boy with short curly dark hair, deep brown skin, red t-shirt with a white star, navy shorts, yellow sneakers. Happy, friendly, gentle expressions. Plain flat white background. No text, no labels, no numbers, no logos, no frames.
```

## 2. Teens and grown-ups

```
Character lineup for a preschool learning game, in EXACTLY the same art style as the attached reference (Bunny, Bear and ME): flat 2D vector cartoon, soft and round, thick smooth outlines in a darker shade of each fill colour (never black), pastel fills with one soft top-left highlight, cute rounded proportions, big shiny eyes with two white highlights, rosy round cheeks, gentle smiles. Draw FIVE original cartoon characters, full body, front view, standing side by side on one invisible ground line, evenly spaced with big gaps, arms relaxed, soft oval shadow under each. Keep them cute and child-friendly (slightly taller and less chibi than the kids: teens about 4 heads tall, adults about 4.5 heads tall): (1) a teen girl about 14, long dark brown ponytail, light skin, lavender sweatshirt, light blue jeans, white sneakers; (2) a teen boy about 14, short wavy brown hair, olive skin, teal t-shirt with a lightning bolt, grey joggers, orange sneakers; (3) a friendly mom wearing a soft coral hijab wrapped neatly, warm smile, light skin, long cream cardigan over a sky-blue top, long navy skirt, comfortable shoes; (4) a friendly mom with shoulder-length wavy brown hair, light olive skin, mustard sweater, dark blue jeans, white sneakers; (5) a friendly dad with short black hair and a short neat beard, light olive skin, green polo shirt, beige trousers, brown sneakers. Happy, kind expressions. Plain flat white background. No text, no labels, no numbers, no logos, no frames.
```

## 3. Cute animals, set A

```
Character lineup for a preschool learning game, in EXACTLY the same art style as the attached reference (Bunny and Bear): flat 2D vector cartoon, soft and round, thick smooth outlines in a darker shade of each fill colour (never black), pastel fills with one soft top-left highlight, chibi proportions (head about 1.3 times the body width, total about 3 heads tall), standing upright on two legs like the reference Bunny and Bear, short rounded arms with mitten paws, big shiny eyes with two white highlights, rosy round cheeks, tiny cute smiles. Draw FIVE original cute animal characters, full body, front view, same height, evenly spaced with big gaps on one invisible ground line, soft oval shadow under each: (1) a ginger kitten with cream belly and muzzle, pink inner ears, tiny lilac scarf; (2) a white puppy with one floppy caramel ear and a caramel patch over one eye, red collar with a gold tag; (3) a panda cub with black ears, eye patches, arms and legs, white body, small bamboo-green bandana; (4) an orange fox cub with a white chest and tail tip, big fluffy tail, small blue bow tie; (5) a baby elephant in soft grey-blue with pink inner ears and a short curled trunk, tiny yellow hat. Happy, friendly expressions. Plain flat white background. No text, no labels, no numbers, no logos, no frames.
```

## 4. Cute animals, set B

```
Character lineup for a preschool learning game, in EXACTLY the same art style as the attached reference (Bunny and Bear): flat 2D vector cartoon, soft and round, thick smooth outlines in a darker shade of each fill colour (never black), pastel fills with one soft top-left highlight, chibi proportions (head about 1.3 times the body width, total about 3 heads tall), standing upright on two legs like the reference Bunny and Bear, short rounded arms with mitten paws, big shiny eyes with two white highlights, rosy round cheeks, tiny cute smiles. Draw FIVE original cute animal characters, full body, front view, same height, evenly spaced with big gaps on one invisible ground line, soft oval shadow under each: (1) a lion cub with a soft round golden mane, cream muzzle, little tail tuft; (2) a baby penguin, navy back, white tummy, orange feet and beak, tiny pink earmuffs; (3) a fluffy yellow duckling with an orange beak and feet, small blue sailor collar; (4) a little pink pig with a round snout, curly tail, green overalls; (5) a white unicorn foal with a pastel rainbow mane and tail and a small golden horn, standing upright like the others. Happy, friendly expressions. Plain flat white background. No text, no labels, no numbers, no logos, no frames.
```

---

## After approval (step 2), per approved character

1. **Model sheet:** front, three-quarter, side and back, plus 8 expressions. Use the "FOLLOW-UP 1" text in
   `love/docs/character-pack/ChatGPT-prompt.md`, with the approved picture attached.
2. **Cut-out parts sheet:** head (front/side/back), eyes (open/blink/happy), mouths (closed/open/smile/O),
   ears or hair, torso, upper/lower arms, hands (rest/open), upper/lower legs, feet, all separate. Use the
   "FOLLOW-UP 2" text in the same file. **This sheet is what moves smoothly in the game:** each part is cut
   out and pinned to the shared skeleton, so the character follows the child's body at any position, 30
   times a second, without flicker.
3. **Motion frames for Bunny's demonstrations** (head → shoulders → knees → toes, jumps, side jumps, turn,
   dance moves): many in-between frames per move, always generated with the approved model sheet attached so
   the character stays the same from frame to frame.
