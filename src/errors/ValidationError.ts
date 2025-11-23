import HttpError from "./HttpError";

class ValidationError extends HttpError {
  statusCode = 400;
  name = "ValidationError";

  constructor(reason: string) {
    super();
    this.message = reason;
  }
}

export default ValidationError;
