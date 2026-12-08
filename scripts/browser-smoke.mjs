import { chromium } from "playwright";
import assert from "node:assert/strict";
const base="http://127.0.0.1:"+(Number(process.env.AUTOAI_PORT||4780)+1);
const browser=await chromium.launch({headless:true});
try{const page=await browser.newPage();await page.goto(base);await page.getByLabel("Professional headline").fill("Full-Stack Developer");await page.getByRole("button",{name:"Save profile"}).click();assert.match(await page.locator("body").innerText(),/Profile saved successfully/);assert.match(await page.locator("body").innerText(),/Full-Stack Developer/);console.log("PASS: sandbox form saved and verified.");}finally{await browser.close();}
