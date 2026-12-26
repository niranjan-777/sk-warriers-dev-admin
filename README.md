# SK Warriers — Private Developer CMS

Standalone private admin dashboard for **SKUCET Volt Clash 3D** ([niranjan-777/sk-warriers](https://github.com/niranjan-777/sk-warriers)).

## Features
- PIN-protected developer login (verified server-side against `ADMIN_PIN`)
- **Global Branding & Slang** editor (live hot-reload via Socket.io)
- **Fighters & 3D Avatars** manager (stats, outfits, arc colors, 12 signature 440V special effects, `.glb`/`.gltf`/`.fbx` & face texture uploads)
- **Live Interactive 3D Preview** with animation testing (`Idle`, `Walk`, `Dash`, `Block`, `Light`, `Heavy`, `440V Special`, `Hit`, `KO`, `Victory`) and live **`Test 440V Effect`** bursts
- **Voice Line & Audio FX Manager** (per-fighter Bass Boost 120Hz, Pitch/Speed, Echo, Reverb, Distortion, Volume, custom `.mp3`/`.wav` upload slots, and dedicated 440V Special SFX upload)

## Setup

```bash
cp .env.example .env
# Set VITE_BACKEND_URL to your live sk-warriers backend (default: http://localhost:3001)

npm install
npm run dev     # runs on http://localhost:5174
```

### Production Build
```bash
npm run build
npm run preview
```
