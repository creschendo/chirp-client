import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { register } from '../../api/auth.js';
import { errorMessage } from '../../lib/format.js';

// [name, label, input type, hint]
const FIELDS = [
  ['username', 'Username', 'text', '3–15 letters, digits or _'],
  ['email', 'Email', 'email', null],
  ['password', 'Password', 'password', '8 or more characters'],
  ['displayName', 'Display name', 'text', 'Optional: defaults to your username'],
];

export default function RegisterPage() {
  const [fields, setFields] = useState({ username: '', email: '', password: '', displayName: '' });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    // displayName is optional; the server defaults it to the username.
    mutationFn: ({ displayName, ...rest }) => register(displayName.trim() ? { ...rest, displayName } : rest),
    onSuccess: (user) => {
      queryClient.setQueryData(['me'], user); // signing up logs you in
      navigate('/');
    },
  });

  const update = (event) => setFields({ ...fields, [event.target.name]: event.target.value });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign up</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(fields);
          }}
        >
          {FIELDS.map(([name, label, type, hint], i) => (
            <div key={name} className="flex flex-col gap-2">
              <Label htmlFor={name}>{label}</Label>
              <Input id={name} name={name} type={type} value={fields[name]} onChange={update} autoFocus={i === 0} />
              {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            </div>
          ))}
          {mutation.isError && <p className="text-sm text-destructive">{errorMessage(mutation.error)}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            Sign up
          </Button>
          <p className="text-sm text-muted-foreground">
            Have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
