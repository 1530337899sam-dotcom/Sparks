import React, { forwardRef } from 'react';
import clsx from 'clsx';

// Injecting keyframes locally since we can't use .css files
const styles = `
@keyframes outerPulse {
    from { background-color: #bef264; } /* lime-300 */
    to { background-color: #f7fee7; } /* lime-50 */
}
@keyframes midPulse {
    from { background-color: #d9f99d; } /* lime-200 */
    to { background-color: #a3e635; } /* lime-400 */
}
@keyframes centerPulse {
    from { background-color: #ffffff; }
    to { background-color: #d9f99d; } /* lime-200 */
}
@keyframes appear {
    0% { opacity: 0; transform: translateY(-100%); }
    4% { opacity: 1; transform: translateY(-10%); }
    95% { opacity: 1; transform: translateY(-10%); }
    97% { opacity: 0.4; transform: translateY(50%); }
    100% { opacity: 0; transform: translateY(100%) scaleY(0%); }
}

.laser-beam-active {
    animation: appear 0.5s linear forwards;
}
.laser-outer {
    animation: outerPulse 1s infinite alternate;
}
.laser-mid {
    animation: midPulse 1.5s infinite alternate;
}
.laser-mid2 {
    animation: midPulse 0.5s infinite alternate;
}
.laser-center {
    animation: centerPulse 2s infinite alternate 0.5s;
}
`;

interface LaserProps {
  activateBeam: boolean;
}

export default forwardRef<HTMLDivElement, LaserProps>(
  ({ activateBeam }, ref) => {
    const laserBaseClasses = 'h-full w-1.5 sm:w-full sm:h-1';

    return (
      <>
        <style>{styles}</style>
        <div
          ref={ref}
          className="h-20 w-40 sm:h-10 sm:w-60 flex flex-col justify-center overflow-visible relative z-10"
        >
          {/* Main Beam Container */}
          <div
            className={clsx(
              'h-40 w-8 sm:h-5 sm:w-[120%] rounded-full overflow-hidden flex justify-center flex-col absolute top-0 left-1/2 -translate-x-1/2',
              activateBeam ? 'laser-beam-active' : 'opacity-0'
            )}
            style={{
              boxShadow: '0 3px 40px #04ff04',
            }}
          >
            <div className={clsx('bg-lime-300 laser-outer', laserBaseClasses)}></div>
            <div className={clsx('bg-lime-500 laser-mid', laserBaseClasses)}></div>
            <div className={clsx('bg-lime-400 laser-center', laserBaseClasses)}></div>
            <div className={clsx('bg-lime-500 laser-mid2', laserBaseClasses)}></div>
            <div className={clsx('bg-lime-300 laser-outer', laserBaseClasses)}></div>
          </div>
        </div>
      </>
    );
  }
);