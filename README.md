# Right Turn Rally

An ASP.NET Core web app with an interactive HTML canvas. Both cars start at `(0, 0)`: Carson Hocevar heads east and Corey Heim heads west.

- Carson Hocevar: No. 77 Chevrolet with a Zeigler-inspired yellow-and-black paint scheme.
- Corey Heim: No. 67 Toyota with a Field & Stream-inspired bright-blue-and-black paint scheme.

![Right Turn Rally race preview](docs/race-preview.png)

## Run locally

The app and browser tests live in separate folders:

```text
.
├── Cars/  ASP.NET Core app and web assets
└── e2e/   Playwright browser tests
```

With the .NET 10 SDK or newer installed, run this from the workspace root:

```powershell
dotnet run --project .\Cars\Cars.csproj --urls http://localhost:5050
```

Open [http://localhost:5050](http://localhost:5050). Enter each car's starting distance, then use **Add right turn** to add another leg after a 90° turn. Enter distances from `0.01` to `10000` in the same units for both cars. The green flag starts the animation. When both cars stop, the dashed line shows their straight-line separation and the checkered flag lets you run the same routes again. Finish coordinates use east as positive X and north as positive Y.

## Run the browser tests

With Node.js 20 or newer and the .NET 10 SDK or newer installed, run these commands from the workspace root:

```powershell
cd .\e2e
npm ci
npx playwright install chromium
npm test
```

Playwright starts and stops the app on port `5051`. The [race tests](e2e/tests/race.spec.js) cover input validation, the checkered flag and replay, right-turn coordinates, and the finish connector on the canvas.
