# ---------- Before the stream ----------
docker stop aws-emulator                 # stop the running emulator so you can start it fresh on camera

# ---------- Part 1: the deployed version on AWS ----------
# Tab 2
npm run cloud:board                      # board reading the real DynamoDB table in AWS (us-east-1); open http://127.0.0.1:5199
# Tab 1
npm run cloud:scan -- Matt               # sends a badge scan to EventBridge in AWS; Matt gets a hoodie on the board

# ---------- Part 2: "the internet is gone" ----------
# Tab 2: Ctrl+C to stop the cloud board

# Tab 1
docker run -d --rm --name aws-emulator --network aws-emulator \
  --cap-drop ALL --security-opt no-new-privileges --read-only \
  -p 127.0.0.1:9297:9297 \
  -v "$HOME/.aws/emulator/9297:/home/emulator/.aws/emulator/9297" \
  aws-emulator                           # starts AWS Emulator on your laptop, reachable only on 127.0.0.1:9297

source ~/.aws/emulator/9297.env          # points the AWS CLI and SDKs at the emulator (endpoint, credentials, certificate)
aws sts get-caller-identity              # proves it: account 000000000000 is the emulator, not AWS

npm run setup                            # creates the same app on the emulator: table, queue, EventBridge rule, Lambda (no queue policy yet)

# Tab 2
npm run board                            # same board, now reading the emulator; refresh http://127.0.0.1:5199

# Tab 1
npm run scan -- Matt                     # this scan never shows up: EventBridge isn't allowed to send to the queue yet
npm run add-policy                       # the fix: a queue policy that lets the badge rule send messages
npm run scan -- Matt Salih               # both appear on the board; space scans a second apart (standard queue, no ordering)

# ---------- After the stream ----------
npm run cloud:teardown                   # removes the AWS resources and the riv-swag-picker-role role