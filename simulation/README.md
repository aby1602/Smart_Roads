# TRUST-ROAD Signal Lab
Open index.html in a browser through GitHub Pages or a local HTTP server.
Use the experiment controls to choose a reproducible seeded scenario. The safety supervisor evaluates new green releases only; it does not control individual vehicles.
Run `node benchmark.cjs 2000 100 600 .30 .80 results` to generate a new benchmark batch and raw trial CSV (Node.js required; no npm dependencies). Replace the starting seed with a disjoint block for new experiments. Retain each batch and all failures. The public benchmark-history.json contains aggregate results; browser sessions are local and do not append automatically.
Version 2.0 adds matched exogenous incursion attempts, live manual vehicle/sensor injection and conflict overlap metric. The first six automated scenarios preserve version 1.0 logic. All traffic and sensor evidence are synthetic and no actuator is connected.

## Local preview
From the repository root, run `python3 -m http.server 8000` and open `http://localhost:8000/simulation/`. The live laboratory and benchmark file are static assets; scheduled experiments are executed separately and publish the aggregate history.
