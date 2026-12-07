import React from 'react';
import { PilotConfig } from '../types/sgx';

interface SgxPilotGlyphProps {
  pilot: PilotConfig;
  size?: number;
  className?: string;
}

/**
 * Official Highbot 2D Toon SVG renderer driven by PilotConfig v2.
 * Always features Highcoon robotic raccoon silhouette (ears, bandit mask, nose, whiskers)
 * with live shell/trim/joints/eyes colors, headgear, visors, chest plate, and orbital relic.
 */
export const SgxPilotGlyph: React.FC<SgxPilotGlyphProps> = ({
  pilot,
  size = 96,
  className = '',
}) => {
  const { shell, trim, joints, eyes } = pilot.colors;
  const uid = React.useId().replace(/:/g, '');

  const eyeHeight =
    pilot.eyelid === 'focused'
      ? 11
      : pilot.eyelid === 'visor_slit'
        ? 6
        : pilot.eyelid === 'wide'
          ? 20
          : 15;

  const patternColor =
    pilot.ink === 'glow' ? eyes : pilot.ink === 'trim' ? trim : joints;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Highbot Avatar"
    >
      <defs>
        <pattern
          id={`pat-${uid}`}
          width={14 - pilot.tile * 2}
          height={14 - pilot.tile * 2}
          patternUnits="userSpaceOnUse"
        >
          {pilot.pattern === 'grid' && (
            <path
              d="M 14 0 L 0 0 0 14"
              stroke={patternColor}
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
          )}
          {pilot.pattern === 'chevron' && (
            <path
              d="M 0 10 L 6 4 L 12 10"
              stroke={patternColor}
              strokeOpacity="0.4"
              strokeWidth="1.4"
            />
          )}
          {pilot.pattern === 'circuit' && (
            <path
              d="M 2 2 H 8 V 8 M 10 10 H 14"
              stroke={patternColor}
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
          )}
          {pilot.pattern === 'hex' && (
            <polygon
              points="6,1 11,4 11,9 6,12 1,9 1,4"
              stroke={patternColor}
              strokeOpacity="0.35"
              strokeWidth="1"
            />
          )}
        </pattern>
      </defs>

      {/* Orbital Relic Back Arc */}
      {pilot.relic === 'orbit' && (
        <ellipse
          cx="110"
          cy="106"
          rx="94"
          ry="24"
          transform="rotate(-14 110 106)"
          stroke={trim}
          strokeWidth="3"
          strokeDasharray="10 6"
          opacity="0.85"
        />
      )}

      {/* Back Relic Emblem */}
      {pilot.relic === 'back' && (
        <polygon
          points="110,18 164,66 150,148 70,148 56,66"
          fill={trim}
          fillOpacity="0.16"
          stroke={trim}
          strokeWidth="2.5"
        />
      )}

      {/* Torso / Shoulders */}
      <polygon
        points="62,158 158,158 172,174 172,212 48,212 48,174"
        fill={shell}
        stroke="#050505"
        strokeWidth="4"
      />
      {pilot.pattern && (
        <polygon
          points="62,158 158,158 172,174 172,212 48,212 48,174"
          fill={`url(#pat-${uid})`}
        />
      )}

      {/* Chest Armor Plate */}
      {pilot.parts.chestDecor && (
        <g>
          <polygon
            points="78,168 142,168 148,176 148,204 72,204 72,176"
            fill={joints}
            stroke="#050505"
            strokeWidth="3"
          />
          {pilot.chestStyle === 'gear' ? (
            <g>
              <circle cx="110" cy="186" r="12" fill={trim} stroke="#050505" strokeWidth="2.5" />
              <circle cx="110" cy="186" r="4.5" fill="#050505" />
            </g>
          ) : (
            <polygon
              points="110,171 124,186 110,201 96,186"
              fill={trim}
              stroke="#050505"
              strokeWidth="2.5"
            />
          )}
        </g>
      )}

      {/* Neck Joint */}
      <rect x="94" y="142" width="32" height="20" fill={joints} stroke="#050505" strokeWidth="3.5" />

      {/* Raccoon Robot Ears */}
      {pilot.parts.ears && (
        <g>
          <polygon points="56,74 42,24 90,52" fill={shell} stroke="#050505" strokeWidth="4" />
          <polygon points="62,67 51,37 80,55" fill={trim} />
          <polygon points="164,74 178,24 130,52" fill={shell} stroke="#050505" strokeWidth="4" />
          <polygon points="158,67 169,37 140,55" fill={trim} />
        </g>
      )}

      {/* Headgear Top Layers */}
      {pilot.headgear === 3 && (
        <path
          d="M110 46 L116 20 L104 24 L112 4"
          stroke={trim}
          strokeWidth="4.5"
          strokeLinecap="square"
        />
      )}
      {pilot.headgear === 4 && (
        <ellipse
          cx="110"
          cy="22"
          rx="42"
          ry="9"
          stroke={eyes}
          strokeWidth="3.5"
          fill="none"
        />
      )}
      {pilot.relic === 'antenna' && (
        <circle cx="110" cy="10" r="6" fill={eyes} stroke="#050505" strokeWidth="2" />
      )}

      {/* Side Discs / Headphones */}
      {(pilot.parts.discs || pilot.headgear === 1 || pilot.headgear === 2) && (
        <g>
          <rect
            x="34"
            y="78"
            width="14"
            height="42"
            fill={pilot.headgear === 1 ? trim : joints}
            stroke="#050505"
            strokeWidth="3.5"
          />
          <rect
            x="172"
            y="78"
            width="14"
            height="42"
            fill={pilot.headgear === 1 ? trim : joints}
            stroke="#050505"
            strokeWidth="3.5"
          />
        </g>
      )}

      {/* Main Angular Robot Head */}
      <polygon
        points="66,46 154,46 174,66 174,132 154,148 66,148 46,132 46,66"
        fill={shell}
        stroke="#050505"
        strokeWidth="4.5"
      />
      {pilot.pattern && (
        <polygon
          points="66,46 154,46 174,66 174,132 154,148 66,148 46,132 46,66"
          fill={`url(#pat-${uid})`}
        />
      )}

      {/* Forehead Trim Band */}
      {pilot.parts.band && (
        <rect x="52" y="54" width="116" height="12" fill={trim} stroke="#050505" strokeWidth="3" />
      )}

      {/* Highcoon Bandit Mask */}
      <polygon
        points="64,76 156,76 164,86 164,114 156,122 64,122 56,114 56,86"
        fill="#0b0e14"
        stroke="#050505"
        strokeWidth="3"
      />

      {/* Glowing Eyes */}
      {pilot.eyelid === 'happy' ? (
        <g stroke={eyes} strokeWidth="5" strokeLinecap="square">
          <path d="M74 102 L86 92 L98 102" />
          <path d="M122 102 L134 92 L146 102" />
        </g>
      ) : (
        <g>
          <rect x="74" y={98 - eyeHeight / 2} width="24" height={eyeHeight} fill={eyes} />
          <rect x="122" y={98 - eyeHeight / 2} width="24" height={eyeHeight} fill={eyes} />
        </g>
      )}

      {/* XR Visors */}
      {pilot.visor === 1 && (
        <polygon
          points="54,78 166,78 170,86 170,116 162,122 58,122 50,116 50,86"
          fill={eyes}
          fillOpacity="0.22"
          stroke={trim}
          strokeWidth="3.5"
        />
      )}
      {pilot.visor === 2 && (
        <rect
          x="52"
          y="85"
          width="116"
          height="24"
          fill={eyes}
          fillOpacity="0.26"
          stroke={trim}
          strokeWidth="3"
        />
      )}
      {pilot.visor === 3 && (
        <g>
          <rect x="64" y="84" width="38" height="26" fill={eyes} fillOpacity="0.25" stroke={trim} strokeWidth="2.5" />
          <rect x="118" y="84" width="38" height="26" fill={eyes} fillOpacity="0.25" stroke={trim} strokeWidth="2.5" />
          <line x1="102" y1="96" x2="118" y2="96" stroke={trim} strokeWidth="3" />
        </g>
      )}
      {pilot.visor === 4 && (
        <polygon
          points="50,76 170,76 162,122 118,116 110,122 102,116 58,122"
          fill={eyes}
          fillOpacity="0.28"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
      )}
      {pilot.visor === 5 && (
        <g>
          <circle cx="84" cy="98" r="18" fill={eyes} fillOpacity="0.22" stroke={trim} strokeWidth="3.5" />
          <circle cx="136" cy="98" r="18" fill={eyes} fillOpacity="0.22" stroke={trim} strokeWidth="3.5" />
          <line x1="102" y1="98" x2="118" y2="98" stroke={trim} strokeWidth="4" />
        </g>
      )}

      {/* Comms Mic Boom */}
      {pilot.headgear === 2 && (
        <path d="M174 108 L156 134 L126 134" stroke={trim} strokeWidth="4" strokeLinecap="square" />
      )}

      {/* Snout Nose & Whiskers */}
      <polygon points="100,126 120,126 110,138" fill="#0d1118" stroke="#050505" strokeWidth="2" />
      <g stroke={trim} strokeWidth="2.5">
        <line x1="56" y1="126" x2="78" y2="128" />
        <line x1="58" y1="135" x2="80" y2="134" />
        <line x1="142" y1="128" x2="164" y2="126" />
        <line x1="140" y1="134" x2="162" y2="135" />
      </g>

      {/* Orbital Relic Front Node */}
      {pilot.relic === 'orbit' && (
        <circle cx="192" cy="84" r="6.5" fill={eyes} stroke="#050505" strokeWidth="2" />
      )}
    </svg>
  );
};
