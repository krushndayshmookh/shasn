import type { GameState, AIDifficulty } from '@shasn/shared';
export type AIAction = {
    type: 'choose_ideology';
    choice: 'A' | 'B';
} | {
    type: 'buy_voter_card';
    cardId: string;
} | {
    type: 'buy_conspiracy_card';
    cardId: string;
} | {
    type: 'end_buy_phase';
} | {
    type: 'place_voter';
    zoneId: string;
    voterCardId: string;
} | {
    type: 'end_place_phase';
} | {
    type: 'gerrymander';
    tokenId: string;
    toZoneId: string;
} | {
    type: 'skip_gerrymander';
};
export declare class AIPlayer {
    readonly id: string;
    readonly difficulty: AIDifficulty;
    constructor(id: string, difficulty: AIDifficulty);
    decideAction(state: GameState): AIAction;
    private getMe;
    private decideIdeology;
    private decideBuy;
    private decidePlacement;
    private pickBestZone;
    private decideGerrymander;
    private getDominantIdeologue;
}
//# sourceMappingURL=AIPlayer.d.ts.map