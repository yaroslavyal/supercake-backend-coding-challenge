import HttpError from "./HttpError";
import { $ZodIssue } from "zod/v4/core";

class ValidationError extends HttpError {
  statusCode = 400;
  name = "ValidationError";
  issues: Partial<$ZodIssue>[];

  constructor(message: string);
  constructor(issues: $ZodIssue[]);
  constructor(issuesOrMessage: $ZodIssue[] | string) {
    super();
    if (Array.isArray(issuesOrMessage)) {
      this.message = "Request input is invalid";
      this.issues = issuesOrMessage.map(({ path, message }) => ({
        path,
        message,
      }));
    } else {
      this.message = issuesOrMessage;
    }
  }

  public toJSON() {
    return {
      ...super.toJSON(),
      issues: this.issues,
    };
  }
}

export default ValidationError;
