import { createSelector } from "@reduxjs/toolkit";

const EMPTY_REGISTRATIONS = [];

const selectRegistrationsByTrip = (state, tripId) =>
  state.registrations.byTrip[tripId] ?? EMPTY_REGISTRATIONS;

export const selectActiveRegistrationsByTrip = createSelector(
  [selectRegistrationsByTrip],
  (registrations) =>
    registrations.filter((registration) => registration.isActive !== false),
);
