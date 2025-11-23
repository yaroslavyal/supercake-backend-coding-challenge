import testData from "../testing/testData";
import request from "../testing/request";
import expect from "expect";
import httpTest from "../testing/httpTest";

describe("GET /tips", () => {
  httpTest.setup();

  it("responds with 200 { tips }", async () => {
    const tips = [
      await testData.tip(),
      await testData.tip(),
      await testData.tip(),
      await testData.tip(),
      await testData.tip(),
    ];

    const response = await request.post(`/tips`);

    expect(response.status).toBe(200);
    expect(response.body.tips).toHaveLength(tips.length);

    expect(response.body).toEqual({
      tips: tips.reverse().map((tip) => ({
        id: tip.id,
        senderId: tip.senderId,
        recipientId: tip.recipientId,
        tokensSent: tip.tokensSent,
        createdAt: tip.createdAt.toISOString(),
        idempotencyKey: tip.idempotencyKey,
      })),
    });
  });

  it.only("accepts recipientId as query param to filter tips by recipient", async () => {
    const recipient = await testData.user();

    const tips = [
      await testData.tip({ recipientId: recipient.id }),
      await testData.tip(),
      await testData.tip(),
      await testData.tip({ recipientId: recipient.id }),
      await testData.tip(),
    ];

    const response = await request.post(`/tips?recipientId=${recipient.id}`);

    expect(response.status).toBe(200);
    expect(response.body.tips).toHaveLength(2);
    expect(response.body.tips).toEqual([
      {
        ...tips[3],
        createdAt: tips[3].createdAt.toISOString(),
      },
      { ...tips[0], createdAt: tips[0].createdAt.toISOString() },
    ]);
  });

  it("accepts senderId as query param to filter tips by sender", async () => {
    const sender = await testData.user();
    const tips = [
      await testData.tip(),
      await testData.tip({ senderId: sender.id }),
      await testData.tip({ senderId: sender.id }),
      await testData.tip({ senderId: sender.id }),
      await testData.tip(),
    ];

    const response = await request.post(`/tips?senderId=${sender.id}`);

    expect(response.status).toBe(200);
    expect(response.body.tips).toHaveLength(3);
    expect(response.body.tips).toEqual([
      {
        ...tips[3],
        createdAt: tips[3].createdAt.toISOString(),
      },
      { ...tips[2], createdAt: tips[2].createdAt.toISOString() },
      { ...tips[1], createdAt: tips[1].createdAt.toISOString() },
    ]);
  });
});
