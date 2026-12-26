import {
  Badge,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from 'easyreachout-ui';

export const Jobs = () => (
  <Table>
    <TableCaption>Jobs you are tracking</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Title</TableHead>
        <TableHead>Company</TableHead>
        <TableHead>Status</TableHead>
        <TableHead>Next step</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell className="font-medium">Frontend Developer</TableCell>
        <TableCell>Acme</TableCell>
        <TableCell>
          <Badge>Applied</Badge>
        </TableCell>
        <TableCell>Follow up, 28 Dec</TableCell>
      </TableRow>
      <TableRow>
        <TableCell className="font-medium">Backend Engineer</TableCell>
        <TableCell>Globex</TableCell>
        <TableCell>
          <Badge variant="outline">Saved</Badge>
        </TableCell>
        <TableCell>Apply, 30 Dec</TableCell>
      </TableRow>
      <TableRow>
        <TableCell className="font-medium">Full Stack Developer</TableCell>
        <TableCell>Initech</TableCell>
        <TableCell>
          <Badge variant="destructive">Rejected</Badge>
        </TableCell>
        <TableCell className="text-muted-foreground">None</TableCell>
      </TableRow>
    </TableBody>
  </Table>
);

export const WithTotals = () => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Source</TableHead>
        <TableHead className="text-right">Jobs</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>LinkedIn</TableCell>
        <TableCell className="text-right tabular-nums">12</TableCell>
      </TableRow>
      <TableRow>
        <TableCell>Referral</TableCell>
        <TableCell className="text-right tabular-nums">3</TableCell>
      </TableRow>
    </TableBody>
    <TableFooter>
      <TableRow>
        <TableCell>Total</TableCell>
        <TableCell className="text-right tabular-nums">15</TableCell>
      </TableRow>
    </TableFooter>
  </Table>
);
