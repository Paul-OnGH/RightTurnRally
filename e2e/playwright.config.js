import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5051";

export default defineConfig({
    testDir: "./tests",
    use: { baseURL, locale: "en-US" },
    webServer: {
        command: `dotnet run --project ../Cars/Cars.csproj --no-launch-profile --urls ${baseURL}`,
        url: baseURL,
    },
});
