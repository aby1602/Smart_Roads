# Smart Roads

An independent smart-road research website by Abi Kumar. The site opens with an animated intersection, then presents the 2021 smart-road paper, the 2026 TRUST-ROAD working draft and research problems.

## Run locally

The website is static HTML, CSS and JavaScript with no build dependencies.

From the website source directory (the directory containing `index.html`), run:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000 in a browser. In the hosted checkout, the website source directory is `dist/`. For this standalone GitHub repository, the website source is at the repository root.

The animation is illustrative, not a traffic-control implementation. TRUST-ROAD is a theoretical working draft, not a field-validated system.
