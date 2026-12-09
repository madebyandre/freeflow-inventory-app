import { z } from "zod";

/** Field rules shared by every endpoint that takes a person's details. */
export const emailField = z
  .string({ error: "Enter a valid email address." })
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const passwordField = z
  .string({ error: "Use at least 8 characters." })
  .min(8, "Use at least 8 characters.")
  .max(128, "Use at most 128 characters.");

export const personNameField = z
  .string({ error: "Enter a name." })
  .trim()
  .min(1, "Enter a name.")
  .max(120, "Use at most 120 characters.");
