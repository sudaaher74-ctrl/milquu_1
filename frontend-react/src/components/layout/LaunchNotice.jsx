import { LAUNCH_MESSAGE } from '../../utils/launch';

const LaunchNotice = () => (
  <p role="status" className="bg-milquu-dark text-white text-center text-xs sm:text-sm font-medium px-4 py-2">
    {LAUNCH_MESSAGE}
  </p>
);

export default LaunchNotice;
