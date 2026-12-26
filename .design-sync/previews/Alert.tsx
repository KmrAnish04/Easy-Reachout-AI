import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  CircleAlertIcon,
  InfoIcon,
} from 'easyreachout-ui';

export const Default = () => (
  <Alert>
    <InfoIcon />
    <AlertTitle>No AI key yet</AlertTitle>
    <AlertDescription>
      Add a key in settings to fill in jobs from a post.
    </AlertDescription>
  </Alert>
);

export const Destructive = () => (
  <Alert variant="destructive">
    <CircleAlertIcon />
    <AlertTitle>Couldn't save the job</AlertTitle>
    <AlertDescription>Check your connection and try again.</AlertDescription>
  </Alert>
);

export const WithAction = () => (
  <Alert>
    <InfoIcon />
    <AlertTitle>Follow-up due today</AlertTitle>
    <AlertDescription>Node.js Developer at Hooli.</AlertDescription>
    <AlertAction>
      <Button size="xs" variant="outline">
        Open
      </Button>
    </AlertAction>
  </Alert>
);
