import { Progress, ProgressLabel, ProgressValue } from 'easyreachout-ui';

export const WithLabel = () => (
  <Progress value={62} className="w-full">
    <ProgressLabel>Monthly AI budget</ProgressLabel>
    <ProgressValue />
  </Progress>
);

export const BarOnly = () => (
  <Progress value={25} aria-label="Import progress" className="w-full" />
);
