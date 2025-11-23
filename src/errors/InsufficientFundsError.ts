import HttpError from "./HttpError";

class InsufficientFundsError extends HttpError {
  statusCode = 400;
  name = "InsufficientFunds";
  message = "Insufficient funds";
}

export default InsufficientFundsError;
