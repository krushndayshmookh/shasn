import type { GameState, Player, AIDifficulty, ResourceType, Resources } from '@shasn/shared';
import {
  canAfford,
  canAffordAnyCost,
  countVotersInZone,
  countPlayerVotersInZone,
  checkMajority,
  totalResources,
  GAME_CONFIG,
  VOTE_BANK_CARDS,
} from '@shasn/shared';

export type AIAction =
  | { type: 'choose_starting_resource'; resource: ResourceType }
  | { type: 'choose_ideology'; choice: 'A' | 'B' }
  | { type: 'discard_resources'; toDiscard: Partial<Resources> }
  | { type: 'buy_voter_card'; cardId: string }
  | { type: 'buy_conspiracy_card'; cardId: string; payment: Partial<Resources> }
  | { type: 'place_voter'; zoneId: string; voterCardId: string }
  | { type: 'gerrymander'; tokenId: string; toZoneId: string }
  | { type: 'end_turn' }
  | { type: 'pass_between_turns' };

export class AIPlayer {
  constructor(
    public readonly id: string,
    public readonly difficulty: AIDifficulty
  ) {}

  decideAction(state: GameState): AIAction {
    switch (state.phase) {
      case 'choose_starting_resources':
        return this.decideStartingResource(state);
      case 'resolve_ideology':
        return this.decideIdeology(state);
      case 'resource_discard':
        return this.decideDiscard(state);
      case 'action_phase':
        return this.decideActionPhase(state);
      case 'between_turns':
        return { type: 'pass_between_turns' };
      default:
        return { type: 'end_turn' };
    }
  }

  private getMe(state: GameState): Player {
    return state.players.find(p => p.id === this.id)!;
  }

  private decideStartingResource(state: GameState): AIAction {
    // Pick the resource most useful for buying voter cards early
    const resources: ResourceType[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];
    if (this.difficulty === 'easy') {
      return { type: 'choose_starting_resource', resource: resources[Math.floor(Math.random() * resources.length)] };
    }
    // Medium/Hard: prefer campaignFunds or streetClout (useful for most cards)
    const preferred: ResourceType[] = ['campaignFunds', 'streetClout', 'publicTrust', 'mediaAttention'];
    const me = this.getMe(state);
    // Pick the resource we have least of
    let minRes: ResourceType = preferred[0];
    let minAmount = me.resources[minRes];
    for (const r of preferred) {
      if (me.resources[r] < minAmount) {
        minAmount = me.resources[r];
        minRes = r;
      }
    }
    return { type: 'choose_starting_resource', resource: minRes };
  }

  private decideIdeology(state: GameState): AIAction {
    const card = state.currentIdeologyCard;
    if (!card) return { type: 'choose_ideology', choice: 'A' };

    if (this.difficulty === 'easy') {
      return { type: 'choose_ideology', choice: Math.random() < 0.5 ? 'A' : 'B' };
    }

    const me = this.getMe(state);
    const totalA = Object.values(card.choiceA.resources).reduce((s, v) => s + (v ?? 0), 0);
    const totalB = Object.values(card.choiceB.resources).reduce((s, v) => s + (v ?? 0), 0);

    if (this.difficulty === 'hard') {
      const dominant = this.getDominantIdeologue(me);
      if (card.choiceA.ideologue === dominant && totalA >= totalB - 1) return { type: 'choose_ideology', choice: 'A' };
      if (card.choiceB.ideologue === dominant && totalB >= totalA - 1) return { type: 'choose_ideology', choice: 'B' };
    }

    return { type: 'choose_ideology', choice: totalA >= totalB ? 'A' : 'B' };
  }

  private decideDiscard(state: GameState): AIAction {
    const me = this.getMe(state);
    const excess = totalResources(me.resources) - GAME_CONFIG.RESOURCE_CAP;
    if (excess <= 0) return { type: 'end_turn' }; // shouldn't happen

    // Discard the resource we have most of (greedy)
    const toDiscard: Partial<Resources> = {};
    let remaining = excess;
    const keys: (keyof Resources)[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];
    keys.sort((a, b) => me.resources[b] - me.resources[a]); // sort descending

    for (const k of keys) {
      if (remaining <= 0) break;
      const take = Math.min(me.resources[k], remaining);
      if (take > 0) toDiscard[k] = take;
      remaining -= take;
    }

    return { type: 'discard_resources', toDiscard };
  }

  private decideActionPhase(state: GameState): AIAction {
    const me = this.getMe(state);

    // 1. If we have pending voter cards, place them
    if (me.pendingVoterCards.length > 0) {
      const voterCard = me.pendingVoterCards[0];
      const targetZone = this.pickBestZone(state, voterCard.pegs);
      if (targetZone) {
        return { type: 'place_voter', zoneId: targetZone, voterCardId: voterCard.id };
      }
    }

    // 2. Try to gerrymander if available
    if (state.gerrymandersUsedThisTurn < state.gerrymandersAvailable) {
      const gerryAction = this.decideGerrymander(state);
      if (gerryAction.type === 'gerrymander') return gerryAction;
    }

    // 3. Try to buy a voter card from HQ mat
    const hqCard = this.pickBestHqCard(state);
    if (hqCard) return { type: 'buy_voter_card', cardId: hqCard };

    // 4. Try to buy a conspiracy card (hard mode)
    if (this.difficulty === 'hard') {
      const conCard = this.pickConspiracyCard(state);
      if (conCard) return conCard;
    }

    // 5. End turn
    return { type: 'end_turn' };
  }

  private pickBestHqCard(state: GameState): string | null {
    const me = this.getMe(state);
    if (state.hqMat.length === 0) return null;

    if (this.difficulty === 'easy') {
      const affordable = state.hqMat.filter(c => canAfford(me.resources, c.cost));
      if (affordable.length > 0) return affordable[Math.floor(Math.random() * affordable.length)].id;
      return null;
    }

    // Medium/Hard: pick highest peg card we can afford
    const sorted = [...state.hqMat].sort((a, b) => b.pegs - a.pegs);
    for (const card of sorted) {
      if (!canAfford(me.resources, card.cost)) continue;
      if (me.pendingVoterCards.length >= 2 && totalResources(me.resources) < 3) break;
      return card.id;
    }
    return null;
  }

  private pickConspiracyCard(state: GameState): AIAction | null {
    const me = this.getMe(state);
    const useful = state.availableConspiracyCards.find(c =>
      canAffordAnyCost(me.resources, c.cost) &&
      ['extra_turn', 'add_voter_self', 'nullify_majority'].includes(c.effectType)
    );
    if (!useful) return null;

    // Pay with whatever resources we have most of
    const payment = this.buildPayment(me.resources, useful.cost);
    if (!payment) return null;

    return { type: 'buy_conspiracy_card', cardId: useful.id, payment };
  }

  private buildPayment(resources: Resources, amount: number): Partial<Resources> | null {
    if (totalResources(resources) < amount) return null;
    const payment: Partial<Resources> = {};
    let remaining = amount;
    const keys: (keyof Resources)[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];
    keys.sort((a, b) => resources[b] - resources[a]); // highest first
    for (const k of keys) {
      if (remaining <= 0) break;
      const use = Math.min(resources[k], remaining);
      if (use > 0) payment[k] = use;
      remaining -= use;
    }
    return remaining <= 0 ? payment : null;
  }

  private pickBestZone(state: GameState, pegsToPlace: number): string | null {
    const me = this.getMe(state);
    const candidates = state.zones.filter(z => {
      if (state.majorityHolders[z.id]) return false;
      if (state.frozenZones.includes(z.id)) return false;
      const current = countVotersInZone(state, z.id);
      return current + pegsToPlace <= z.voterSlots;
    });

    if (candidates.length === 0) return null;

    if (this.difficulty === 'easy') {
      return candidates[Math.floor(Math.random() * candidates.length)].id;
    }

    const scored = candidates.map(z => {
      const myVoters = countPlayerVotersInZone(state, this.id, z.id);
      const needed = z.majorityThreshold - myVoters;
      let score = 0;

      if (needed <= pegsToPlace) score += 100;
      else score += Math.max(0, 20 - needed * 3);

      if (this.difficulty === 'hard') {
        for (const p of state.players) {
          if (p.id === this.id) continue;
          const theirVoters = countPlayerVotersInZone(state, p.id, z.id);
          if (theirVoters >= z.majorityThreshold - 1) score += 40;
        }
      }

      if (z.volatileSlots.length > 0) score += 5;
      return { zoneId: z.id, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.zoneId ?? null;
  }

  private decideGerrymander(state: GameState): AIAction {
    // Find a non-majority opponent voter to disrupt, or move own voter to better position
    const me = this.getMe(state);

    // Get zones where player holds majority (non-coalition)
    const myMajorityZones = Object.entries(state.majorityHolders)
      .filter(([, holder]) => holder === this.id)
      .map(([zid]) => zid);

    if (myMajorityZones.length === 0) return { type: 'end_turn' };

    for (const mzid of myMajorityZones) {
      const mz = state.zones.find(z => z.id === mzid);
      if (!mz) continue;
      const adjacentZones = mz.adjacentZones;
      const allValidZones = [mzid, ...adjacentZones];

      // Hard: try to move opponent's voter
      if (this.difficulty === 'hard') {
        for (const sourceZoneId of allValidZones) {
          const opponentTokens = state.voterTokens.filter(
            t => t.zoneId === sourceZoneId && t.playerId !== this.id && !t.isMajority && !t.isVolatile
          );
          if (opponentTokens.length === 0) continue;

          for (const targetZoneId of allValidZones) {
            if (targetZoneId === sourceZoneId) continue;
            if (state.majorityHolders[targetZoneId]) continue;
            const targetZone = state.zones.find(z => z.id === targetZoneId);
            if (!targetZone) continue;
            const current = countVotersInZone(state, targetZoneId);
            if (current >= targetZone.voterSlots) continue;
            return { type: 'gerrymander', tokenId: opponentTokens[0].id, toZoneId: targetZoneId };
          }
        }
      }

      // Move own voter closer to completing a majority elsewhere
      for (const sourceZoneId of allValidZones) {
        const myTokens = state.voterTokens.filter(
          t => t.zoneId === sourceZoneId && t.playerId === this.id && !t.isMajority && !t.isVolatile
        );
        if (myTokens.length === 0) continue;

        for (const targetZoneId of allValidZones) {
          if (targetZoneId === sourceZoneId) continue;
          if (state.majorityHolders[targetZoneId]) continue;
          const targetZone = state.zones.find(z => z.id === targetZoneId);
          if (!targetZone) continue;
          const current = countVotersInZone(state, targetZoneId);
          if (current >= targetZone.voterSlots) continue;
          const myVoters = countPlayerVotersInZone(state, this.id, targetZoneId);
          if (targetZone.majorityThreshold - myVoters - 1 <= 0) {
            return { type: 'gerrymander', tokenId: myTokens[0].id, toZoneId: targetZoneId };
          }
        }
      }
    }

    return { type: 'end_turn' };
  }

  private getDominantIdeologue(player: Player): string {
    const counts = player.ideologueCounts;
    let dominant = 'idealist';
    let max = 0;
    for (const [k, v] of Object.entries(counts)) {
      if (v > max) { max = v; dominant = k; }
    }
    return dominant;
  }
}
