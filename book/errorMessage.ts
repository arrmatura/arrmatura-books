/** The message of a caught value of unknown type: an `Error`'s own, else the value as text. */
export const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));
