// Access to the customer's audio bucket in S3.
//
// There is no AWS key in this project. Vercel gives each deployment a
// short-lived OIDC token, and awsCredentialsProvider trades it with AWS STS
// for temporary credentials under AWS_ROLE_ARN. That role can list, read and
// add files in this one bucket. It cannot delete them or reach anything else.

import {
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";

const bucket = process.env.AWS_S3_BUCKET;

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: awsCredentialsProvider({ roleArn: process.env.AWS_ROLE_ARN! }),
});

export async function audioExists(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (error) {
    if (error instanceof NotFound) return false;
    throw error; // access denied, wrong region and so on should be loud
  }
}

// A link to one audio file that stops working after 15 minutes. The
// transcription step reads the file through it and sends the audio to the
// model. The bucket stays private and the link is never stored.
export async function signedAudioUrl(key: string): Promise<string> {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn: 15 * 60,
  });
}

// Stores an audio file. Used only when the file is not in the bucket yet.
export async function putAudio(key: string, audio: Buffer): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: audio,
      ContentType: "audio/mpeg",
    }),
  );
}
