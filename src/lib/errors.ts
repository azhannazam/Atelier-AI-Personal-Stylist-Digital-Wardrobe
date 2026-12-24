export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export const unauthorized = () => new ApiError(401, "Please sign in to continue.", "unauthorized");
export const notFound = (what = "Resource") => new ApiError(404, `${what} not found.`, "not_found");
export const badRequest = (msg: string) => new ApiError(400, msg, "bad_request");
