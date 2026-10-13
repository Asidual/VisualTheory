import { formatNumber } from '../../components/lab-kit/format';

interface Props {
  caption: string;
  headers: { key: string; raw: string; score: string; weight: string };
  tokens: readonly string[];
  raw: readonly number[];
  scores: readonly number[];
  weights: readonly number[];
  top: number;
}

/** Step-by-step numbers of one attention row: dot product, score, weight (with a bar). */
export default function ScoreTable({ caption, headers, tokens, raw, scores, weights, top }: Props) {
  return (
    <div className="sa-table-wrap">
    <table className="sa-table" data-testid="sa-score-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{headers.key}</th>
          <th scope="col">{headers.raw}</th>
          <th scope="col">{headers.score}</th>
          <th scope="col">{headers.weight}</th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((token, j) => (
          <tr key={j} className={j === top ? 'sa-top' : undefined}>
            <th scope="row">{token}</th>
            <td>{formatNumber(raw[j], 3)}</td>
            <td>{formatNumber(scores[j], 3)}</td>
            <td className="sa-bar-cell">
              <span className="sa-bar">
                <span className="sa-bar-track" aria-hidden="true">
                  <span className="sa-bar-fill" style={{ width: `${(weights[j] * 100).toFixed(1)}%`, display: 'block' }} />
                </span>
                <span className="sa-bar-number">{formatNumber(weights[j], 2)}</span>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
