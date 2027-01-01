import { describe, expect, it } from "vitest";
import { homeGraphSchema, pageHead } from "./seo";
import { homeAnswers, homeDescription } from "@/data/home-answers";

describe("public discoverability facts", () => {
  it("declares the app free and uses the confirmed customer domain", () => {
    const graph = homeGraphSchema(homeDescription, homeAnswers)["@graph"];
    const app = graph.find((node) => node["@type"] === "WebApplication");
    expect(app).toMatchObject({ url: "https://anontalk.online/", isAccessibleForFree: true, offers: { price: "0" } });
    expect(pageHead({ title: "Vent", description: "Free", path: "/vent-anonymously" }).links).toEqual([{ rel: "canonical", href: "https://anontalk.online/vent-anonymously" }]);
  });
  it("keeps FAQ answers identical to the visible source", () => {
    const faq = homeGraphSchema(homeDescription, homeAnswers)["@graph"].find((node) => node["@type"] === "FAQPage");
    expect(faq).toMatchObject({ mainEntity: homeAnswers.map(({ question, answer }) => ({ name: question, acceptedAnswer: { text: answer } })) });
  });
});