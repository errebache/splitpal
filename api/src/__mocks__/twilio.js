const twilio = jest.fn(() => ({
  messages: {
    create: jest.fn().mockResolvedValue({ sid: 'SM-mock-sid' }),
  },
}));
module.exports = twilio;
