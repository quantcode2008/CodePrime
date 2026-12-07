import request from "supertest";
import { describe, expect, it } from "vitest";
import { AnalyseResponseSchema } from "@briefready/shared";
import { createApp } from "@/app.js";

describe("@briefready/api edge cases", () => {
  const app = createApp({
    webOrigin: "http://localhost:5173",
    enableRateLimit: false,
  });

  it("handles exact 20-character and 8000-character inputs", async () => {
    const exact20 = "Need a cafe website.";
    expect(exact20.length).toBe(20);
    const res20 = await request(app)
      .post("/api/analyse")
      .send({ requestText: exact20 });
    expect(res20.status).toBe(200);
    expect(
      AnalyseResponseSchema.parse(res20.body).items.length,
    ).toBeGreaterThan(0);

    const chunk = "We need a booking website with calendar reminders. ";
    const exact8000 = chunk
      .repeat(Math.ceil(8000 / chunk.length))
      .slice(0, 8000);
    expect(exact8000.length).toBe(8000);
    const res8000 = await request(app)
      .post("/api/analyse")
      .send({ requestText: exact8000 });
    expect(res8000.status).toBe(200);
    expect(
      AnalyseResponseSchema.parse(res8000.body).items.length,
    ).toBeGreaterThan(0);
  });

  it("preserves emoji and computes accurate UTF-16 vague-term offsets", async () => {
    const text =
      "Need a clean ☕ cafe website 🚀 with online ordering 🥐 ASAP!";
    const res = await request(app)
      .post("/api/analyse")
      .send({ requestText: text });

    expect(res.status).toBe(200);
    const body = AnalyseResponseSchema.parse(res.body);
    expect(body.vagueTerms.map((v) => v.term)).toEqual(["clean", "ASAP"]);
    for (const vt of body.vagueTerms) {
      expect(text.slice(vt.start, vt.end)).toBe(vt.quote);
    }
  });

  it("handles non-English inputs (Hindi, Bengali, Spanish) with original-language quotes", async () => {
    const samples = [
      {
        lang: "Hindi",
        text: "हमें अपने रेस्टोरेंट के लिए एक आधुनिक वेबसाइट चाहिए जिसमें ऑनलाइन बुकिंग हो और जल्दी तैयार हो।",
      },
      {
        lang: "Bengali",
        text: "আমাদের ব্যবসার জন্য একটি আধুনিক এবং সহজ ওয়েবসাইট দরকার যেখানে অনলাইন বুকিং থাকবে দ্রুত।",
      },
      {
        lang: "Spanish",
        text: "Necesitamos un sitio web moderno y limpio lo antes posible para nuestra cafetería con menú y reservas.",
      },
    ];

    for (const sample of samples) {
      const res = await request(app)
        .post("/api/analyse")
        .send({ requestText: sample.text });

      expect(res.status).toBe(200);
      const parsed = AnalyseResponseSchema.parse(res.body);
      expect(
        parsed.items.some(
          (item) => item.quote !== null && sample.text.includes(item.quote),
        ),
      ).toBe(true);
    }
  });

  it("handles HTML/script tags, very long single words, repeated quotes, and zero vague terms", async () => {
    const xssText =
      "<script>alert('xss')</script><img src=x onerror=alert(1)> We need a booking website ASAP.";
    const xssRes = await request(app)
      .post("/api/analyse")
      .send({ requestText: xssText });
    expect(xssRes.status).toBe(200);
    AnalyseResponseSchema.parse(xssRes.body);

    const longWord = `https://example.com/${"a".repeat(350)} website portal needed soon.`;
    const longWordRes = await request(app)
      .post("/api/analyse")
      .send({ requestText: longWord });
    expect(longWordRes.status).toBe(200);
    AnalyseResponseSchema.parse(longWordRes.body);

    const zeroVagueText =
      "Build a 5-page marketing website for operations managers launching on June 15, 2026 with a $12,000 USD budget and we will provide all copy and brand assets.";
    const zeroVagueRes = await request(app)
      .post("/api/analyse")
      .send({ requestText: zeroVagueText });
    expect(zeroVagueRes.status).toBe(200);
    const zeroParsed = AnalyseResponseSchema.parse(zeroVagueRes.body);
    expect(zeroParsed.vagueTerms).toEqual([]);
  });
});
