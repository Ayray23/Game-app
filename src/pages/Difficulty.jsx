import React from 'react';
import { levels } from '../lib/strategy';
import { save } from '../lib/arenaRecords';
import './matchMenu.css';

const tips = [
  'Learn the board against a relaxed opponent.',
  'Practice spotting simple attacks.',
  'Expect sharper moves and fewer mistakes.',
  'Tough defense. Make every move count.',
  'The strongest setting. Plan several moves ahead.',
  'Adjusts to your wins and losses as you play.',
];

export default function Difficulty({ level, setLevel }) {
  return (
    <fieldset className="difficulty">
      <legend>Computer difficulty</legend>
      <div className="level-grid">
        {levels.map((name, i) => (
          <label key={name}>
            <input
              type="radio"
              name="difficulty"
              value={i}
              checked={i === level}
              onChange={() => {
                setLevel(i);
                save('level', i);
              }}
            />
            <span>
              {i === 5 ? (
                <b aria-hidden="true">∞</b>
              ) : (
                <i aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <em
                      key={n}
                      style={{
                        height: 4 + 2 * n,
                        opacity: n <= i + 1 ? 1 : 0.23,
                      }}
                    />
                  ))}
                </i>
              )}
              {name}
            </span>
          </label>
        ))}
      </div>
      <p aria-live="polite">{tips[level]}</p>
    </fieldset>
  );
}
