import HttpError from "./HttpError";

export class ResourceLockedError extends HttpError {
  statusCode = 423;
  name = "ResourceLockedError";

  constructor(public resource: string) {
    super();
    this.message = `${resource} is currently locked`;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      resource: this.resource,
    };
  }
}
