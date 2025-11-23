import { Response } from "supertest";
import expect from "expect";

async function expectInsufficientFunds(responsePromise: Promise<Response>) {
  const response = await responsePromise;

  expect(response.status).toBe(409);
  expect(response.body).toEqual({
    error: "InsufficientFundsError",
    message: "Insufficient funds",
  });
}

export default expectInsufficientFunds;
