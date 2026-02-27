import { VOTER_CARDS, canAfford, countVotersInZone, countPlayerVotersInZone, totalResources, } from '@shasn/shared';
export class AIPlayer {
    constructor(id, difficulty) {
        this.id = id;
        this.difficulty = difficulty;
    }
    decideAction(state) {
        switch (state.phase) {
            case 'resolve_ideology':
                return this.decideIdeology(state);
            case 'buy_phase':
                return this.decideBuy(state);
            case 'place_voters':
                return this.decidePlacement(state);
            case 'gerrymandering':
                return this.decideGerrymander(state);
            default:
                return { type: 'end_buy_phase' };
        }
    }
    getMe(state) {
        return state.players.find(p => p.id === this.id);
    }
    decideIdeology(state) {
        const card = state.currentIdeologyCard;
        if (!card)
            return { type: 'choose_ideology', choice: 'A' };
        if (this.difficulty === 'easy') {
            return { type: 'choose_ideology', choice: Math.random() < 0.5 ? 'A' : 'B' };
        }
        const me = this.getMe(state);
        // Medium/Hard: choose the option that gives more total resources
        const totalA = Object.values(card.choiceA.resources).reduce((s, v) => s + (v ?? 0), 0);
        const totalB = Object.values(card.choiceB.resources).reduce((s, v) => s + (v ?? 0), 0);
        if (this.difficulty === 'hard') {
            // Also consider ideologue progression — boost the ideologue we're strongest in
            const dominant = this.getDominantIdeologue(me);
            if (card.choiceA.ideologue === dominant && totalA >= totalB - 1)
                return { type: 'choose_ideology', choice: 'A' };
            if (card.choiceB.ideologue === dominant && totalB >= totalA - 1)
                return { type: 'choose_ideology', choice: 'B' };
        }
        return { type: 'choose_ideology', choice: totalA >= totalB ? 'A' : 'B' };
    }
    decideBuy(state) {
        const me = this.getMe(state);
        if (this.difficulty === 'easy') {
            // Buy a random affordable voter card
            const affordable = VOTER_CARDS.filter(c => canAfford(me.resources, c.cost));
            if (affordable.length > 0) {
                const pick = affordable[Math.floor(Math.random() * affordable.length)];
                return { type: 'buy_voter_card', cardId: pick.id };
            }
            return { type: 'end_buy_phase' };
        }
        // Medium/Hard: prefer to buy 2-peg or 3-peg cards if affordable
        const sortedCards = [...VOTER_CARDS].sort((a, b) => b.pegs - a.pegs);
        for (const card of sortedCards) {
            if (!canAfford(me.resources, card.cost))
                continue;
            // Don't buy if we already have pending voters and resources are low
            if (me.pendingVoterCards.length >= 2 && totalResources(me.resources) < 3) {
                break;
            }
            if (this.difficulty === 'hard') {
                // Hard: also consider conspiracy cards if useful ones are in shop
                const usefulConspiracy = state.availableConspiracyCards.find(c => canAfford(me.resources, c.cost) &&
                    ['extra_turn', 'add_voter_self', 'nullify_majority'].includes(c.effectType));
                if (usefulConspiracy && card.pegs === 1) {
                    return { type: 'buy_conspiracy_card', cardId: usefulConspiracy.id };
                }
            }
            return { type: 'buy_voter_card', cardId: card.id };
        }
        return { type: 'end_buy_phase' };
    }
    decidePlacement(state) {
        const me = this.getMe(state);
        if (me.pendingVoterCards.length === 0)
            return { type: 'end_place_phase' };
        const voterCard = me.pendingVoterCards[0];
        const targetZone = this.pickBestZone(state, voterCard.pegs);
        if (!targetZone)
            return { type: 'end_place_phase' };
        return { type: 'place_voter', zoneId: targetZone, voterCardId: voterCard.id };
    }
    pickBestZone(state, pegsToPlace) {
        const me = this.getMe(state);
        const candidates = state.zones.filter(z => {
            if (state.majorityHolders[z.id])
                return false;
            if (state.frozenZones.includes(z.id))
                return false;
            const current = countVotersInZone(state, z.id);
            return current + pegsToPlace <= z.voterSlots;
        });
        if (candidates.length === 0)
            return null;
        if (this.difficulty === 'easy') {
            return candidates[Math.floor(Math.random() * candidates.length)].id;
        }
        // Score each zone
        const scored = candidates.map(z => {
            const myVoters = countPlayerVotersInZone(state, this.id, z.id);
            const totalVoters = countVotersInZone(state, z.id);
            const needed = z.majorityThreshold - myVoters;
            let score = 0;
            // Prefer zones where we're close to majority
            if (needed <= pegsToPlace)
                score += 100; // can win now
            else
                score += Math.max(0, 20 - needed * 3);
            // Prefer zones where opponent is close (defensive)
            if (this.difficulty === 'hard') {
                for (const p of state.players) {
                    if (p.id === this.id)
                        continue;
                    const theirVoters = countPlayerVotersInZone(state, p.id, z.id);
                    if (theirVoters >= z.majorityThreshold - 1)
                        score += 40; // block them
                }
            }
            // Prefer volatile zones (trigger headlines can help)
            if (z.isVolatile)
                score += 5;
            return { zoneId: z.id, score };
        });
        scored.sort((a, b) => b.score - a.score);
        return scored[0]?.zoneId ?? null;
    }
    decideGerrymander(state) {
        const fromZoneId = state.pendingGerrymander;
        if (!fromZoneId)
            return { type: 'skip_gerrymander' };
        const fromZone = state.zones.find(z => z.id === fromZoneId);
        if (!fromZone)
            return { type: 'skip_gerrymander' };
        if (this.difficulty === 'easy') {
            return { type: 'skip_gerrymander' };
        }
        // Find a non-majority opponent voter to move out (disrupt their strategy)
        const adjacentZoneIds = fromZone.adjacentZones;
        const allValidSources = [fromZoneId, ...adjacentZoneIds];
        const allValidTargets = [fromZoneId, ...adjacentZoneIds];
        // Try to move an opponent's voter to a zone where they're weaker
        if (this.difficulty === 'hard') {
            for (const sourceZoneId of allValidSources) {
                const opponentTokens = state.voterTokens.filter(t => t.zoneId === sourceZoneId && t.playerId !== this.id && !t.isMajority);
                if (opponentTokens.length === 0)
                    continue;
                const token = opponentTokens[0];
                // Move to adjacent zone that doesn't benefit them
                for (const targetZoneId of allValidTargets) {
                    if (targetZoneId === sourceZoneId)
                        continue;
                    if (state.majorityHolders[targetZoneId])
                        continue;
                    const targetZone = state.zones.find(z => z.id === targetZoneId);
                    if (!targetZone)
                        continue;
                    const current = countVotersInZone(state, targetZoneId);
                    if (current >= targetZone.voterSlots)
                        continue;
                    return { type: 'gerrymander', tokenId: token.id, toZoneId: targetZoneId };
                }
            }
        }
        // Medium: try to move our own voter to where we need it
        for (const sourceZoneId of allValidSources) {
            const myTokens = state.voterTokens.filter(t => t.zoneId === sourceZoneId && t.playerId === this.id && !t.isMajority);
            if (myTokens.length === 0)
                continue;
            for (const targetZoneId of allValidTargets) {
                if (targetZoneId === sourceZoneId)
                    continue;
                if (state.majorityHolders[targetZoneId])
                    continue;
                const targetZone = state.zones.find(z => z.id === targetZoneId);
                if (!targetZone)
                    continue;
                const current = countVotersInZone(state, targetZoneId);
                if (current >= targetZone.voterSlots)
                    continue;
                const myVoters = countPlayerVotersInZone(state, this.id, targetZoneId);
                const needed = targetZone.majorityThreshold - myVoters - 1;
                if (needed <= 0) {
                    return { type: 'gerrymander', tokenId: myTokens[0].id, toZoneId: targetZoneId };
                }
            }
        }
        return { type: 'skip_gerrymander' };
    }
    getDominantIdeologue(player) {
        const counts = player.ideologueCounts;
        let dominant = 'idealist';
        let max = 0;
        for (const [k, v] of Object.entries(counts)) {
            if (v > max) {
                max = v;
                dominant = k;
            }
        }
        return dominant;
    }
}
//# sourceMappingURL=AIPlayer.js.map