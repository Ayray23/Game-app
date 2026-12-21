const MILESTONES = [
  { id: 'first-match', title: 'First match', metric: 'totalGames', target: 1, unit: 'match' },
  { id: 'first-win', title: 'First victory', metric: 'wins', target: 1, unit: 'win' },
  { id: 'five-wins', title: 'Five victories', metric: 'wins', target: 5, unit: 'wins' },
  { id: 'ten-matches', title: 'Ten matches', metric: 'totalGames', target: 10, unit: 'matches' },
  { id: 'ten-wins', title: 'Ten victories', metric: 'wins', target: 10, unit: 'wins' },
  { id: 'twenty-five-matches', title: 'Twenty-five matches', metric: 'totalGames', target: 25, unit: 'matches' },
  { id: 'twenty-five-wins', title: 'Twenty-five victories', metric: 'wins', target: 25, unit: 'wins' },
];

export function getProgression(profile = {}) {
  const points = Math.max(0, Number(profile.points) || 0);
  const wins = Math.max(0, Number(profile.wins) || 0);
  const totalGames = Math.max(0, Number(profile.totalGames) || 0);
  const milestones = MILESTONES.map((item) => {
    const value = item.metric === 'wins' ? wins : totalGames;
    return { ...item, value, unlocked: value >= item.target };
  });
  const nextMilestone = milestones.find((item) => !item.unlocked) || null;
  const levelPoints = points % 15;
  return {
    points,
    level: Math.floor(points / 15) + 1,
    levelPoints,
    pointsToNextLevel: 15 - levelPoints,
    levelProgress: levelPoints / 15,
    milestones,
    unlockedCount: milestones.filter((item) => item.unlocked).length,
    nextMilestone: nextMilestone
      ? {
          ...nextMilestone,
          remaining: Math.max(0, nextMilestone.target - nextMilestone.value),
          progress: Math.min(1, nextMilestone.value / nextMilestone.target),
        }
      : null,
  };
}
