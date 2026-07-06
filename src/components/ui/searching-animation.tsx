import React from 'react';
import styled from 'styled-components';

interface SearchingAnimationProps {
  size?: number;
}

export const SearchingAnimation: React.FC<SearchingAnimationProps> = ({ size = 160 }) => {
  const scale = size / 200; // Original loader design is 200x200

  return (
    <StyledWrapper style={{ transform: `scale(${scale})` }}>
      <div className="loader">
        <div className="loader__inner" />
        <div className="loader__orbit">
          <div className="loader__dot" />
          <div className="loader__dot" />
          <div className="loader__dot" />
          <div className="loader__dot" />
        </div>
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  display: inline-block;
  transform-origin: center;
  transition: transform 0.2s ease-out;

  .loader {
    position: relative;
    width: 200px;
    height: 200px;
    border-radius: 50%;
    /* Smooth green/emerald radial gradient glow matching the screenshot */
    background: radial-gradient(
      circle,
      rgba(74, 222, 128, 0.15) 30%,
      transparent 70%
    );
    overflow: hidden;
  }

  /* Outside spinning circle - emerald green border */
  .loader::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 4px solid transparent;
    border-top-color: #4ade80;
    animation: loader-spin 2s linear infinite;
  }

  /* Inside rotating blur circle - emerald gradient */
  .loader::after {
    content: "";
    position: absolute;
    inset: 10%;
    border-radius: 50%;
    background: conic-gradient(from 90deg, rgba(74, 222, 128, 0.4), transparent);
    filter: blur(4px);
    animation: loader-spin-reverse 1.5s linear infinite;
  }

  /* Center pulsing green dot */
  .loader__inner {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 32px;
    height: 32px;
    background: #4ade80;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    box-shadow: 0 0 25px rgba(74, 222, 128, 0.9), 0 0 50px rgba(5, 150, 105, 0.6);
    animation: loader-pulse 1s ease-in-out infinite;
  }

  /* Orbiting path for dots */
  .loader__orbit {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    animation: orbit-rotate 3s linear infinite;
  }

  /* Orbiting dots with soft glow */
  .loader__dot {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 8px;
    height: 8px;
    background: #4ade80;
    border-radius: 50%;
    box-shadow: 0 0 8px rgba(74, 222, 128, 0.8);
  }

  /* Rotate dots positions on orbit path */
  .loader__dot:nth-child(1) {
    transform: rotate(0deg) translate(60px);
  }
  .loader__dot:nth-child(2) {
    transform: rotate(90deg) translate(60px);
  }
  .loader__dot:nth-child(3) {
    transform: rotate(180deg) translate(60px);
  }
  .loader__dot:nth-child(4) {
    transform: rotate(270deg) translate(60px);
  }

  /* Animations */
  @keyframes loader-spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }

  @keyframes loader-spin-reverse {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(-360deg);
    }
  }

  @keyframes loader-pulse {
    0%,
    100% {
      transform: translate(-50%, -50%) scale(1);
      box-shadow: 0 0 20px rgba(74, 222, 128, 0.7), 0 0 40px rgba(5, 150, 105, 0.5);
    }
    50% {
      transform: translate(-50%, -50%) scale(1.15);
      box-shadow: 0 0 35px rgba(74, 222, 128, 0.95), 0 0 60px rgba(5, 150, 105, 0.7);
    }
  }

  @keyframes orbit-rotate {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }
`;
