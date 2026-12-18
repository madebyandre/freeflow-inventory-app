import { z } from "zod";
import { currencyCodes } from "../../shared/currencies.js";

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

const supportedCurrencies = new Set(currencyCodes);

/** An ISO 4217 code such as "USD", in any letter case. */
export const currencyField = z
  .string({ error: "Choose a valid currency." })
  .trim()
  .toUpperCase()
  .refine((code) => supportedCurrencies.has(code), "Choose a valid currency.");
