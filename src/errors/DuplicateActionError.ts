import HttpError from "./HttpError";

export class DuplicateActionError extends HttpError {
  statusCode = 409;
  name = "DuplicateActionError";
  message = "Duplicate action";
}
