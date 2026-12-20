// TEST ONLY: a fake OpenAI-compatible endpoint returning fixed answers, so the
// AI workflow can be tested locally without a real key or any cost.
import http from "node:http";
const port = Number(process.env.PORT ?? 8787);
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const msg = JSON.parse(body || "{}").messages?.at(-1)?.content ?? "";
    let content;
    if (msg.includes('"follow_up_days"')) content = JSON.stringify({ subject: null, body: "Good afternoon,\n\nThis is a TEST draft from the mock AI.\n\nAL WASEEM GLOBAL SOLUTIONS", rationale: "Mock rationale.", follow_up_days: 5 });
    else if (msg.includes('"reasons_to_approach"')) content = JSON.stringify({ score: 72, score_reason: "Mock: sells visas in Lagos.", reasons_to_approach: ["Mock reason"], concerns: [], unknowns: ["Mock unknown"], next_action: "Mock next action", suggested_channel: "whatsapp" });
    else if (msg.includes('"leads"')) content = JSON.stringify({ leads: [
      { name: "Sunrise Wings Travels", phone: "0802 555 0101", city: "Ikeja", services: ["flights", "visa"], evidence: "Sunrise Wings Travels — Ikeja" },
      { name: "Invented Agency That Is Not In Text", phone: "000", city: "Nowhere", services: [] }] });
    else content = "**Answer**\n\nMock analyst answer.\n\n**Verified facts**\n- Mock fact\n\n| Item | Value |\n|---|---|\n| A | 1 |";
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1200, completion_tokens: 300 } }));
  });
}).listen(port, "0.0.0.0", () => console.log("mock AI on " + port));
