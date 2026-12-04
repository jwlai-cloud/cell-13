// What happens between "the Level is solved" and the Complete_Card or End_Card (wiring code).
//
// The reception desk goes inert the moment the Level is solved, so no edit can land while the Guests
// settle, the celebration plays or the Finale runs. An edit during the Finale used to cancel it in the
// Hotel and the End_Card never came (handover 20, A1). The card's own show() keeps the desk inert and its
// hide() frees it. If no card follows (the Level was restarted or left before the celebration ended),
// the desk is freed here instead.
export type SolvedFlowDeps = {
  /** The reception desk panel. Only its `inert` flag is used. */
  desk: { inert: boolean };
  hotel: {
    whenGuestsSettled(cb: () => void): void;
    celebrate(cb: () => void): void;
  };
  /** The solved chord, played once the Guests have settled. */
  playChord(): void;
  /** Move the game on to its card (`GameState.completeLevel`). */
  completeLevel(): void;
  /** True while the Complete_Card or End_Card is showing. */
  cardShowing(): boolean;
};

export function runSolvedFlow(deps: SolvedFlowDeps): void {
  deps.desk.inert = true;
  deps.hotel.whenGuestsSettled(() => {
    deps.playChord();
    deps.hotel.celebrate(() => {
      deps.completeLevel();
      if (!deps.cardShowing()) deps.desk.inert = false;
    });
  });
}
