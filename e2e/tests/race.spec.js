import { expect, test } from "@playwright/test";

function distanceInput(page, car, leg) {
    return page.getByRole("spinbutton", { name: `${car}: ${leg}`, exact: true });
}

async function addTurn(page, car, turn) {
    await page.getByRole("button", { name: `Add right turn for ${car}` }).click();
    return distanceInput(page, car, `After turn ${turn}`);
}

test.beforeEach(async ({ page }) => {
    await page.goto("/");
});

test("shows both numbered liveries at the starting line", async ({ page }) => {
    await expect(page.getByText("No. 77 Carson Hocevar", { exact: true })).toBeVisible();
    await expect(page.getByText("No. 67 Corey Heim", { exact: true })).toBeVisible();

    await expect.poll(() => page.getByRole("img", { name: /Race map/ }).evaluate((canvas) => {
        const { width, height } = canvas;
        const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
        let yellowAboveOrigin = false;
        let blueBelowOrigin = false;
        for (let i = 0; i < pixels.length; i += 4) {
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            const aboveOrigin = i / 4 < width * Math.floor(height / 2);
            if (aboveOrigin && r > 200 && g > 150 && b < 90) yellowAboveOrigin = true;
            if (!aboveOrigin && r < 100 && g > 130 && b > 200) blueBelowOrigin = true;
            if (yellowAboveOrigin && blueBelowOrigin) break;
        }
        return { yellowAboveOrigin, blueBelowOrigin };
    })).toEqual({ yellowAboveOrigin: true, blueBelowOrigin: true });
});

test("validates the routes, animates a 125-unit finish, and supports replay", async ({ page }) => {
    const start = page.getByRole("button", { name: "Start race", exact: true });
    const status = page.getByRole("status");
    const ready = status.getByText("Ready at the starting line.", { exact: true });
    const racing = status.getByText("The cars are racing.", { exact: true });
    await distanceInput(page, "Carson Hocevar", "Start distance").fill("60");
    await distanceInput(page, "Corey Heim", "Start distance").fill("40");
    const a = await addTurn(page, "Carson Hocevar", 1);
    await expect(a).toBeFocused();
    await start.click();
    await expect(a).toBeFocused();
    await expect(ready).toBeVisible();

    await a.fill("30");
    const b = await addTurn(page, "Corey Heim", 1);
    await b.fill("0");
    await start.click();
    await expect(b).toBeFocused();
    await expect(ready).toBeVisible();

    await b.fill("45");
    await start.click();
    await expect(racing).toBeVisible();
    await expect(a).toBeDisabled();
    const result = page.getByText("Finish distance: 125 units", { exact: true });
    await expect(result).toBeVisible();
    await expect(status).toContainText("Carson Hocevar: (60, -30) \u00b7 Corey Heim: (-40, 45)");

    const replay = page.getByRole("button", { name: "Race again" });
    await expect(replay).toContainText("\u{1f3c1}");
    await replay.click();
    await expect(racing).toBeVisible();
    await expect(result).toBeVisible();

    await page.getByRole("button", { name: "Remove turn 1 for Carson Hocevar" }).click();
    await expect(a).toHaveCount(0);
    await expect(start).toBeEnabled();
    await expect(ready).toBeVisible();
});

test("draws the finish connector even on a hundredth-unit route", async ({ page }) => {
    await distanceInput(page, "Carson Hocevar", "Start distance").fill("0.01");
    await distanceInput(page, "Corey Heim", "Start distance").fill("0.02");
    await page.getByRole("button", { name: "Start race", exact: true }).click();
    await expect(page.getByText("Finish distance: 0.03 units", { exact: true })).toBeVisible();

    const whitePixels = await page.locator("canvas").evaluate((canvas) => {
        const row = Math.floor(canvas.height / 2);
        const pixels = canvas.getContext("2d").getImageData(0, row, canvas.width, 1).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] > 245 && pixels[i + 1] > 245 && pixels[i + 2] > 245 && pixels[i + 3] > 245) {
                count++;
            }
        }
        return count;
    });
    expect(whitePixels).toBeGreaterThan(20);
});

test("three right turns can return both cars to the origin", async ({ page }) => {
    for (const car of ["Carson Hocevar", "Corey Heim"]) {
        await distanceInput(page, car, "Start distance").fill("10");
        for (let turn = 1; turn <= 3; turn++) {
            const input = await addTurn(page, car, turn);
            await input.fill("10");
        }
    }

    await page.getByRole("button", { name: "Start race", exact: true }).click();
    await expect(page.getByText("Finish distance: 0 units", { exact: true })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Carson Hocevar: (0, 0) \u00b7 Corey Heim: (0, 0)");
});
