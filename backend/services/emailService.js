const PRODUCTION_FRONTEND_URL = 'https://clientportal-evo.vercel.app';

class EmailService {
  static async sendEmail(to, subject, html, text) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.SENDER_EMAIL;

    if (!apiKey || !senderEmail) {
      throw new Error('Brevo email configuration is incomplete');
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: {
          name: process.env.BREVO_SENDER_NAME || 'Evo Tech',
          email: senderEmail
        },
        to: [{ email: to.email, name: to.name }],
        subject,
        htmlContent: html,
        textContent: text
      })
    });

    const responseBody = await response.text();
    if (!response.ok) {
      throw new Error(`Brevo email request failed (${response.status}): ${responseBody}`);
    }

    return responseBody ? JSON.parse(responseBody) : {};
  }

  /**
   * Send invoice email to client
   */
  static async sendInvoiceEmail(invoice, client, project) {
    try {
      return await this.sendEmail(
        client,
        `Invoice #${invoice.invoiceNumber} from Evo Tech`,
        this.generateInvoiceEmailHTML(invoice, client, project),
        this.generateInvoiceEmailText(invoice, client, project)
      );
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  /**
   * Send project update notification
   */
  static async sendProjectUpdateEmail(project, client, updateDetails) {
    try {
      return await this.sendEmail(
        client,
        `Project Update: ${project.name}`,
        this.generateProjectUpdateHTML(project, client, updateDetails),
        this.generateProjectUpdateText(project, client, updateDetails)
      );
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  /**
   * Send welcome email to new users
   */
  static async sendWelcomeEmail(user) {
    try {
      return await this.sendEmail(
        user,
        'Welcome to Evo Tech Client Portal',
        this.generateWelcomeHTML(user),
        this.generateWelcomeText(user)
      );
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  /**
   * Send password reset email
   */
  static async sendPasswordResetEmail(user, resetToken) {
    try {
      let frontendUrl = process.env.FRONTEND_URL;
      if (!frontendUrl && process.env.NODE_ENV === 'production') {
        console.warn('FRONTEND_URL is not set in production; using the production frontend URL');
        frontendUrl = PRODUCTION_FRONTEND_URL;
      }

      if (!frontendUrl) {
        throw new Error('FRONTEND_URL is required to send password reset emails');
      }

      let frontendOrigin = new URL(frontendUrl);
      const localHostnames = ['localhost', '127.0.0.1', '[::1]'];
      if (process.env.NODE_ENV === 'production' &&
        (localHostnames.includes(frontendOrigin.hostname) || frontendOrigin.hostname.endsWith('.localhost'))) {
        console.warn('FRONTEND_URL points to localhost in production; using the production frontend URL');
        frontendOrigin = new URL(PRODUCTION_FRONTEND_URL);
      }

      const resetUrl = new URL('/reset-password', frontendOrigin);
      resetUrl.searchParams.set('token', resetToken);

      return await this.sendEmail(
        user,
        'Password Reset Request - Evo Tech',
        this.generatePasswordResetHTML(user, resetUrl.toString()),
        this.generatePasswordResetText(user, resetUrl.toString())
      );
    } catch (error) {
      console.error('Email service error:', error);
      throw error;
    }
  }

  /**
   * Generate invoice email HTML
   */
  static generateInvoiceEmailHTML(invoice, client, project) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice #${invoice.invoiceNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #007bff; padding-bottom: 20px; margin-bottom: 30px; }
          .invoice-details { background: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 30px; }
          .amount { font-size: 24px; font-weight: bold; color: #007bff; }
          .btn { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>EVO TECH</h1>
            <p>Client Portal Invoice</p>
          </div>
          
          <h2>Invoice #${invoice.invoiceNumber}</h2>
          
          <div class="invoice-details">
            <p><strong>Amount Due:</strong> <span class="amount">$${invoice.total}</span></p>
            <p><strong>Due Date:</strong> ${new Date(invoice.dueDate).toLocaleDateString()}</p>
            <p><strong>Status:</strong> ${invoice.status.toUpperCase()}</p>
          </div>
          
          ${project ? `<p><strong>Project:</strong> ${project.name}</p>` : ''}
          
          <p>Dear ${client.name},</p>
          
          <p>Please find attached your invoice #${invoice.invoiceNumber} for the amount of $${invoice.total}.</p>
          
          <p>If you have any questions about this invoice, please don't hesitate to contact us.</p>
          
          <p>Thank you for your business!</p>
          
          <div class="footer">
            <p>Evo Tech Client Portal</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate invoice email text
   */
  static generateInvoiceEmailText(invoice, client, project) {
    return `
Invoice #${invoice.invoiceNumber} from Evo Tech

Amount Due: $${invoice.total}
Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}
Status: ${invoice.status.toUpperCase()}
${project ? `Project: ${project.name}` : ''}

Dear ${client.name},

Please find attached your invoice #${invoice.invoiceNumber} for the amount of $${invoice.total}.

If you have any questions about this invoice, please don't hesitate to contact us.

Thank you for your business!

---
Evo Tech Client Portal
This is an automated message. Please do not reply to this email.
    `;
  }

  /**
   * Generate project update email HTML
   */
  static generateProjectUpdateHTML(project, client, updateDetails) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Project Update: ${project.name}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #28a745; padding-bottom: 20px; margin-bottom: 30px; }
          .progress-bar { background: #e9ecef; border-radius: 10px; height: 20px; margin: 10px 0; }
          .progress-fill { background: #28a745; height: 100%; border-radius: 10px; transition: width 0.3s; }
          .update-details { background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0; }
          .btn { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>EVO TECH</h1>
            <p>Project Update Notification</p>
          </div>
          
          <h2>Project: ${project.name}</h2>
          
          <div class="update-details">
            <p><strong>Current Progress:</strong> ${project.progress}%</p>
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${project.progress}%"></div>
            </div>
            <p><strong>Status:</strong> ${project.status}</p>
            <p><strong>Due Date:</strong> ${new Date(project.dueDate).toLocaleDateString()}</p>
          </div>
          
          <p>Dear ${client.name},</p>
          
          <p>We wanted to update you on the progress of your project "${project.name}".</p>
          
          ${updateDetails.description ? `<p><strong>Update:</strong> ${updateDetails.description}</p>` : ''}
          
          <p>You can view the full project details and track progress in your client portal.</p>
          
          <p>If you have any questions or need additional information, please don't hesitate to contact us.</p>
          
          <div class="footer">
            <p>Evo Tech Client Portal</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate project update email text
   */
  static generateProjectUpdateText(project, client, updateDetails) {
    return `
Project Update: ${project.name}

Current Progress: ${project.progress}%
Status: ${project.status}
Due Date: ${new Date(project.dueDate).toLocaleDateString()}

Dear ${client.name},

We wanted to update you on the progress of your project "${project.name}".

${updateDetails.description ? `Update: ${updateDetails.description}` : ''}

You can view the full project details and track progress in your client portal.

If you have any questions or need additional information, please don't hesitate to contact us.

---
Evo Tech Client Portal
This is an automated message. Please do not reply to this email.
    `;
  }

  /**
   * Generate welcome email HTML
   */
  static generateWelcomeHTML(user) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to Evo Tech Client Portal</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #007bff; padding-bottom: 20px; margin-bottom: 30px; }
          .welcome-box { background: #e7f3ff; padding: 20px; border-radius: 5px; margin: 20px 0; }
          .btn { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>EVO TECH</h1>
            <p>Welcome to Your Client Portal</p>
          </div>
          
          <div class="welcome-box">
            <h2>Welcome, ${user.name}!</h2>
            <p>Thank you for joining the Evo Tech Client Portal. We're excited to have you on board!</p>
          </div>
          
          <p>Your account has been successfully created and you now have access to:</p>
          
          <ul>
            <li>View and track your projects</li>
            <li>Access invoices and payment information</li>
            <li>Upload required files and documents</li>
            <li>Communicate with our team</li>
            <li>Monitor project progress in real-time</li>
          </ul>
          
          <p>To get started, please log in to your portal using your email address and the password you created.</p>
          
          <p>If you have any questions or need assistance, our support team is here to help!</p>
          
          <div class="footer">
            <p>Evo Tech Client Portal</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate welcome email text
   */
  static generateWelcomeText(user) {
    return `
Welcome to Evo Tech Client Portal

Welcome, ${user.name}!

Thank you for joining the Evo Tech Client Portal. We're excited to have you on board!

Your account has been successfully created and you now have access to:

- View and track your projects
- Access invoices and payment information
- Upload required files and documents
- Communicate with our team
- Monitor project progress in real-time

To get started, please log in to your portal using your email address and the password you created.

If you have any questions or need assistance, our support team is here to help!

---
Evo Tech Client Portal
This is an automated message. Please do not reply to this email.
    `;
  }

  /**
   * Generate password reset email HTML
   */
  static generatePasswordResetHTML(user, resetUrl) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset Request - Evo Tech</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #dc3545; padding-bottom: 20px; margin-bottom: 30px; }
          .reset-box { background: #fff3cd; padding: 20px; border-radius: 5px; margin: 20px 0; border: 1px solid #ffeaa7; }
          .btn { display: inline-block; padding: 12px 24px; background: #dc3545; color: white; text-decoration: none; border-radius: 5px; }
          .warning { color: #856404; font-size: 14px; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>EVO TECH</h1>
            <p>Password Reset Request</p>
          </div>
          
          <div class="reset-box">
            <h2>Password Reset Request</h2>
            <p>Hello ${user.name},</p>
            
            <p>We received a request to reset your password for your Evo Tech Client Portal account.</p>
            
            <p>Click the button below to reset your password:</p>
            
            <p style="text-align: center;">
              <a href="${resetUrl}" class="btn">Reset Password</a>
            </p>
            
            <p class="warning">
              <strong>Important:</strong> This link will expire in 1 hour for security reasons. 
              If you didn't request this password reset, please ignore this email.
            </p>
          </div>
          
          <p>If the button above doesn't work, you can copy and paste this link into your browser:</p>
          <p>${resetUrl}</p>
          
          <div class="footer">
            <p>Evo Tech Client Portal</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate password reset email text
   */
  static generatePasswordResetText(user, resetUrl) {
    return `
Password Reset Request - Evo Tech

Hello ${user.name},

We received a request to reset your password for your Evo Tech Client Portal account.

Click the link below to reset your password:

${resetUrl}

Important: This link will expire in 1 hour for security reasons. 
If you didn't request this password reset, please ignore this email.

---
Evo Tech Client Portal
This is an automated message. Please do not reply to this email.
    `;
  }
}

module.exports = EmailService;
