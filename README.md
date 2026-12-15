# 🎂 Happy Birthday, made of words

A birthday surprise in the browser. Thousands of glowing words (joy, wish, smile, the person's name and more) drift in a galaxy, spiral down and **build a 3D three-tier cake**, one tier after another. Then the candles light up, a music box plays *Happy Birthday*, and you make a wish and **blow out the candles into your mic**. The cake unravels into giant "Happy Birthday ‹name›" text made of the same words, with fireworks, confetti and a handwritten letter.

Built with Three.js using custom GLSL shaders, bloom and the Web Audio API. There are no image or audio files: every sound is synthesized live.

## Personalise it

Add URL parameters:

```
?name=Riya&from=Ansh&msg=Your%20own%20letter%20text
```

| param  | what it does                                              |
|--------|-----------------------------------------------------------|
| `name` | whose birthday it is (default: Aditi): shown in the title, the cake and the text |
| `from` | signs the letter                                          |
| `msg`  | replaces the default letter                               |

Or press **"✎ make one for someone"** on the start screen to build and copy a link.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/?name=Riya
```

`?demo=lit` and `?demo=text` jump straight to the finished cake or the text scene, for tweaking.

## How it works

- `js/words.js`: draws every word into a glyph atlas. It generates the cake (tiers, frosting dollops, drips, strawberries, sprinkles, candles) as a list of oriented word placements, and samples the "Happy Birthday" text shape.
- `js/main.js`: one instanced mesh holds all the words. The vertex shader blends each word between three states (galaxy → cake → text), with a staggered spiral flight. It also runs the story timeline, the camera rig, the mic "blow" detection and the fireworks.
- `js/fx.js`: sky, stars, flame shader, GPU-friendly sparks and 2D confetti.
- `js/audio.js`: a music-box synth, a pad, chimes, a reverb and the firework booms.
