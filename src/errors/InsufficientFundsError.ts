import HttpError from "./HttpError";

class InsufficientFundsError extends HttpError {
  statusCode = 409;
  name = "InsufficientFundsError";
  message = "Insufficient funds";
}

export default InsufficientFundsError;
