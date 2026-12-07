import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login } from '../../api/auth.js';
import { errorMessage } from '../../lib/format.js';

export default function LoginPage() {
  const [fields, setFields] = useState({ login: '', password: '' });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(['me'], user);
      navigate('/');
    },
  });

  const update = (event) => setFields({ ...fields, [event.target.name]: event.target.value });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Log in</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(fields);
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="login">Username or email</Label>
            <Input id="login" name="login" value={fields.login} onChange={update} autoFocus />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" value={fields.password} onChange={update} />
          </div>
          {mutation.isError && <p className="text-sm text-destructive">{errorMessage(mutation.error)}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            Log in
          </Button>
          <p className="text-sm text-muted-foreground">
            No account? <Link to="/register">Sign up</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
