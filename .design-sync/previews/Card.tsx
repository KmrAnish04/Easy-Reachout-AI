import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from 'easyreachout-ui';

export const JobCard = () => (
  <Card>
    <CardHeader>
      <CardTitle>Frontend Developer</CardTitle>
      <CardDescription>Acme, Bengaluru</CardDescription>
      <CardAction>
        <Badge>Applied</Badge>
      </CardAction>
    </CardHeader>
    <CardContent>
      Builds the customer dashboard with React and TypeScript.
    </CardContent>
    <CardFooter className="gap-2">
      <Button size="sm">View job</Button>
      <Button size="sm" variant="outline">
        Edit
      </Button>
    </CardFooter>
  </Card>
);

export const Small = () => (
  <Card size="sm">
    <CardHeader>
      <CardTitle>Next step</CardTitle>
      <CardDescription>Monday, 28 December</CardDescription>
    </CardHeader>
    <CardContent>Follow up with Priya about the interview.</CardContent>
  </Card>
);
