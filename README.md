# LeafLens – AI Plant Disease Detector

Upload a leaf photo -> get likely disease, severity, treatments, prevention + a chat tutor (LeafBuddy).
Multi-language answers (English, Telugu, Hindi, Tamil, Spanish).

## Files
- index.html, style.css, app.js  -> the website
- netlify/functions/analyze.js   -> leaf analysis (keeps your API key secret)
- netlify/functions/chat.js      -> chatbot
- netlify.toml                   -> Netlify settings

## Deploy (GitHub -> Netlify)
1. Create a GitHub repo and upload ALL these files (keep the folder structure).
2. Netlify > Add new site > Import from Git > pick the repo. Leave build command empty. Deploy.
3. Site settings > Environment variables > add ANTHROPIC_API_KEY (get one at console.anthropic.com).
4. Deploys > Trigger deploy > Deploy site. Open your live link.

Optional variable: ANTHROPIC_MODEL (default claude-haiku-5-5; use claude-sonnet-5-5 for higher accuracy).

## Run locally
npm i -g netlify-cli
echo ANTHROPIC_API_KEY=your_key > .env
netlify dev
