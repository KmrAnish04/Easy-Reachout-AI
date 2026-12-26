import { Label, Switch } from 'easyreachout-ui';

export const WithSwitch = () => (
  <div className="flex items-center gap-2">
    <Switch id="l-alerts" defaultChecked />
    <Label htmlFor="l-alerts">Follow-up alerts</Label>
  </div>
);
