# Overhaul plan (Malik, Dec 25 late): "pay incredible attention to every hero"
Status markers: [ ] todo, [x] done

## 1. Select screen: every hero must look good standing there
- [x] Rim spots tinted by hero colour made navy brown and blue lavender; now mixed 65% toward white
- [x] Select size bug (scale overwritten every frame) fixed
- [x] AI showcase poses sel_* (Shanks/Yami/Beni/Kisame good). Drole uses fight_idle_empty (shows 4 arms). Asta sword rest [-0.3,0.3,0.9]
- [x] Drole v3 (true look: teal, brown hair, gold bands, bead belt, mustard trousers), Asta v2 (true look) models
- [ ] Portraits for Drole v3 + Asta v2 (icon_giant/icon_unblessed)
- [ ] Gojo lean-back pose, Kizaru stilt legs
- [ ] Grip polish: fingers don't wrap hilts (handstudio.mjs; needs 2+ configs or ffmpeg vstack fails)
- [ ] Per-hero showcase idle (scratchpad idles.sh grid); no wide fight-lunges
  - Gojo: hands in pockets (pocketHands) · Asta: sword on shoulder, upright · Yami: katana on shoulder, lazy
  - Kizaru: stilt legs, fix proportions (thigh/shin scale) · Drole: pale blue, 4 arms legible, head in frame, calm regal
- [ ] Weapon grips checked in close-ups (handstudio / __camBone)

## 2. Unique move sets (no sharing between heroes or with bosses)
Shared now: Kizaru<->Benimaru (5 kicks/cast), Benimaru<->Drole (box_cross), Yami=Warlord wl_*, Kisame=Ferryman fy_*,
Asta=Ashe gs_*, Shanks=Kakashi mocap kit. Source: Mixamo via his browser (free). fal ~$1.15 left, so don't rely on it.
- [ ] Benimaru: fire brawler, kicks + flame palms · [ ] Kizaru: light kicks, lazy, precise
- [ ] Drole: heavy ground slams, giant · [ ] Yami: katana, two-hand · [ ] Kisame: huge sword, brutal
- [ ] Asta: greatsword, reckless · [ ] Shanks: one-hand sabre, elegant

## 2b. Generated clips: bm_*, kz_*, dr_*, ym_*, ks_*, as_*, cp_* (9 each) + sel_*; dump with mx_dump then retarget onto hv_ashe.glb
## 3. VFX AAA (src/fx/Fire.ts done + fxlab.html; next: wire into Benimaru kit replacing Bolts) (Benimaru fire first: no squiggly lines; flipbook/volumetric fire, heat, embers, smoke)
## 4. Likeness re-tests: fresh Claude agent, neutral image, UI text hidden (NOT ChatGPT)
## 5. Launch video: best moments, edited, narration (ElevenLabs) + music; rewatch; email him (his gmail)
## 6. Deploy to Vercel at the end; push every commit
