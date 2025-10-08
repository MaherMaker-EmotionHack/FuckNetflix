# DigitalOcean Deployment Troubleshooting Guide

## Current Issues and Fixes

### 1. Port Configuration ✅ FIXED
- **Issue**: Default port was 3000, but DigitalOcean expects 8080
- **Fix**: Changed default port to 8080 in `server.js`
- **Status**: Server now defaults to port 8080

### 2. Server Binding ✅ ALREADY CORRECT
- **Status**: Server is correctly binding to `0.0.0.0` to accept external traffic
- **Code**: `this.server.listen(this.port, '0.0.0.0', ...)`

## Debugging Steps

### Step 1: Check Deployment Status
1. Go to your DigitalOcean Apps dashboard
2. Check if the deployment is "Live" or still "Building"
3. Look for any deployment errors in the build logs

### Step 2: Test Health Endpoints
Once deployed, try these URLs:
- `https://fuck00netflix-fidrt.ondigitalocean.app/health`
- `https://fuck00netflix-fidrt.ondigitalocean.app/debug`

### Step 3: Check Environment Variables
Ensure these are set in DigitalOcean App Platform:
```
EMAIL_USER=your-gmail@gmail.com
EMAIL_PASSWORD=your-app-specific-password
EMAIL_HOST=imap.gmail.com
EMAIL_PORT=993
EMAIL_TLS=true
EMAIL_SEARCH_FROM=netflix
NODE_ENV=production
```

### Step 4: Verify Build Configuration
In DigitalOcean App Platform, ensure:
- **Source**: Connected to your GitHub repo
- **Branch**: main (or your deployment branch)
- **Build Command**: `npm install` (or leave empty)
- **Run Command**: `npm start`
- **HTTP Port**: 8080

## Common DigitalOcean Issues

### 1. Build Failure
- Check the build logs in DigitalOcean console
- Ensure all dependencies are in `package.json`
- Verify Node.js version compatibility

### 2. Environment Variables
- Missing email credentials will cause initialization to fail
- Check that all required env vars are set in the app settings

### 3. Health Check Failure
- DigitalOcean performs health checks on `/`
- If the health check fails, the app shows as "not ready"
- Our server serves `index.html` on `/` which should pass health checks

### 4. Domain/Routing Issues
- Sometimes DigitalOcean domains take time to propagate
- Try accessing with `curl` to see raw response
- Check if HTTPS is enforced properly

## Testing Commands

### Local Testing
```bash
# Start server locally
npm start

# Test health endpoint
curl http://localhost:8080/health

# Test debug endpoint
curl http://localhost:8080/debug
```

### Production Testing
```bash
# Test health endpoint
curl https://fuck00netflix-fidrt.ondigitalocean.app/health

# Test debug endpoint
curl https://fuck00netflix-fidrt.ondigitalocean.app/debug

# Test with verbose output
curl -v https://fuck00netflix-fidrt.ondigitalocean.app/
```

## Next Steps

1. **Redeploy**: Push the port fix and redeploy on DigitalOcean
2. **Check Logs**: Monitor the DigitalOcean runtime logs for errors
3. **Test Endpoints**: Use the debug endpoints to verify the app is responding
4. **Environment Setup**: Ensure all required environment variables are configured

## Expected Log Output
After the fix, you should see:
```
Netflix Code Monitor server running on port 8080
Environment: production
Access the dashboard at: http://localhost:8080
```

The localhost URL in the log is just for reference - the actual external URL will be your DigitalOcean domain.

## Email Configuration
For Gmail, you need:
1. Enable 2-factor authentication
2. Generate an App-Specific Password
3. Use the app password (not your regular Gmail password)
4. Set `EMAIL_USER` to your full Gmail address
5. Set `EMAIL_PASSWORD` to the app-specific password