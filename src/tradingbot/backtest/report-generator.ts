/**
 * Report generation functions
 */

import { BacktestResult, PerformanceReport } from './types';

/**
 * Generates a comprehensive performance report
 */
export function generateReport(results: BacktestResult): PerformanceReport {
  const score = calculateScore(results);
  const grade = getGrade(score);

  return {
    summary: {
      score,
      grade,
      overallAssessment: getAssessment(score, results)
    },
    metrics: results,
    strengths: identifyStrengths(results),
    weaknesses: identifyWeaknesses(results),
    recommendations: generateRecommendations(results)
  };
}

/**
 * Calculates an overall performance score (0-100)
 */
function calculateScore(results: BacktestResult): number {
  let score = 0;

  // Win rate component (max 25 points)
  score += Math.min(25, results.winRate * 25);

  // Profit factor component (max 25 points)
  score += Math.min(25, Math.min(results.profitFactor, 5) * 5);

  // Sharpe ratio component (max 20 points)
  score += Math.min(20, Math.max(0, results.sharpeRatio) * 4);

  // Drawdown component (max 15 points)
  score += Math.max(0, 15 - (results.maxDrawdownPercent * 3));

  // Consistency component (max 15 points)
  const consistency = results.averageWin / Math.max(1, Math.abs(results.averageLoss));
  score += Math.min(15, consistency * 3);

  return Math.round(score);
}

/**
 * Converts score to letter grade
 */
function getGrade(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/**
 * Generates an overall assessment based on score and results
 */
function getAssessment(score: number, results: BacktestResult): string {
  if (score >= 80) {
    return "Excellent performance! The strategy shows strong potential with good risk-adjusted returns.";
  } else if (score >= 70) {
    return "Good performance. The strategy is profitable but could benefit from some improvements.";
  } else if (score >= 60) {
    return "Average performance. The strategy may be profitable but has significant drawbacks.";
  } else {
    return "Poor performance. The strategy needs substantial improvements before live trading.";
  }
}

/**
 * Identifies strengths of the strategy
 */
function identifyStrengths(results: BacktestResult): string[] {
  const strengths: string[] = [];

  if (results.winRate > 0.6) {
    strengths.push(`High win rate (${(results.winRate * 100).toFixed(1)}%)`);
  }

  if (results.profitFactor > 2) {
    strengths.push(`Strong profit factor (${results.profitFactor.toFixed(2)})`);
  }

  if (results.sharpeRatio > 1) {
    strengths.push(`Good risk-adjusted returns (Sharpe: ${results.sharpeRatio.toFixed(2)})`);
  }

  if (results.maxDrawdownPercent < 10) {
    strengths.push(`Low maximum drawdown (${results.maxDrawdownPercent.toFixed(1)}%)`);
  }

  if (results.averageWin / Math.abs(results.averageLoss) > 2) {
    strengths.push(`Favorable win/loss ratio (${(results.averageWin / Math.abs(results.averageLoss)).toFixed(2)}:1)`);
  }

  if (strengths.length === 0) {
    strengths.push("No significant strengths identified");
  }

  return strengths;
}

/**
 * Identifies weaknesses of the strategy
 */
function identifyWeaknesses(results: BacktestResult): string[] {
  const weaknesses: string[] = [];

  if (results.winRate < 0.4) {
    weaknesses.push(`Low win rate (${(results.winRate * 100).toFixed(1)}%)`);
  }

  if (results.profitFactor < 1.2) {
    weaknesses.push(`Weak profit factor (${results.profitFactor.toFixed(2)})`);
  }

  if (results.sharpeRatio < 0.5) {
    weaknesses.push(`Poor risk-adjusted returns (Sharpe: ${results.sharpeRatio.toFixed(2)})`);
  }

  if (results.maxDrawdownPercent > 20) {
    weaknesses.push(`High maximum drawdown (${results.maxDrawdownPercent.toFixed(1)}%)`);
  }

  if (results.averageWin / Math.abs(results.averageLoss) < 1) {
    weaknesses.push(`Unfavorable win/loss ratio (${(results.averageWin / Math.abs(results.averageLoss)).toFixed(2)}:1)`);
  }

  if (results.totalTrades < 30) {
    weaknesses.push(`Low number of trades (${results.totalTrades}) - results may not be statistically significant`);
  }

  if (weaknesses.length === 0) {
    weaknesses.push("No significant weaknesses identified");
  }

  return weaknesses;
}

/**
 * Generates recommendations for improving the strategy
 */
function generateRecommendations(results: BacktestResult): string[] {
  const recommendations: string[] = [];

  if (results.winRate < 0.4) {
    recommendations.push("Consider adding additional filters to improve entry timing and increase win rate");
  }

  if (results.profitFactor < 1.2) {
    recommendations.push("Review stop-loss and take-profit levels to improve profit factor");
  }

  if (results.maxDrawdownPercent > 20) {
    recommendations.push("Implement stricter risk management to reduce maximum drawdown");
  }

  if (results.averageWin / Math.abs(results.averageLoss) < 1) {
    recommendations.push("Work on letting winners run longer and cutting losses quicker");
  }

  if (results.totalTrades < 30) {
    recommendations.push("Test over a longer period or more symbols to get more statistically significant results");
  }

  if (recommendations.length === 0) {
    recommendations.push("Continue with current strategy but monitor performance closely");
  }

  return recommendations;
}

/**
 * Formats the report for console output
 */
export function formatReport(report: PerformanceReport): string {
  let output = '\n' + '═'.repeat(80) + '\n';
  output += '📊 BACKTEST PERFORMANCE REPORT\n';
  output += '═'.repeat(80) + '\n';

  // Summary
  output += `Overall Score: ${report.summary.score}/100 (${report.summary.grade})\n`;
  output += `Assessment: ${report.summary.overallAssessment}\n\n`;

  // Key Metrics
  output += '📈 KEY METRICS:\n';
  output += `Total Trades: ${report.metrics.totalTrades}\n`;
  output += `Win Rate: ${(report.metrics.winRate * 100).toFixed(2)}%\n`;
  output += `Total Return: $${report.metrics.totalReturn.toFixed(2)} (${report.metrics.totalReturnPercent.toFixed(2)}%)\n`;
  output += `Annualized Return: ${report.metrics.annualizedReturn.toFixed(2)}%\n`;
  output += `Sharpe Ratio: ${report.metrics.sharpeRatio.toFixed(2)}\n`;
  output += `Max Drawdown: ${report.metrics.maxDrawdownPercent.toFixed(2)}%\n`;
  output += `Profit Factor: ${report.metrics.profitFactor.toFixed(2)}\n`;
  output += `Average Trade Return: ${report.metrics.averageTradeReturn.toFixed(2)}%\n`;
  output += `Average Win/Loss: ${report.metrics.averageWin.toFixed(2)}% / ${report.metrics.averageLoss.toFixed(2)}%\n`;
  output += `Best/Worst Trade: ${report.metrics.bestTrade.toFixed(2)}% / ${report.metrics.worstTrade.toFixed(2)}%\n\n`;

  // Strengths
  output += '✅ STRENGTHS:\n';
  report.strengths.forEach(strength => {
    output += `  • ${strength}\n`;
  });
  output += '\n';

  // Weaknesses
  output += '⚠️ WEAKNESSES:\n';
  report.weaknesses.forEach(weakness => {
    output += `  • ${weakness}\n`;
  });
  output += '\n';

  // Recommendations
  output += '💡 RECOMMENDATIONS:\n';
  report.recommendations.forEach(recommendation => {
    output += `  • ${recommendation}\n`;
  });

  output += '═'.repeat(80) + '\n';

  return output;
}